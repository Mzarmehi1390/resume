import test from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileMessageRepository } from "../src/infrastructure/persistence/file-message-repository.js";

test("updates recent messages without truncating older records", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-messages-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    const records = Array.from({ length: 125 }, (_, index) => ({
      id: `message-${index}`,
      name: `Sender ${index}`,
      status: "unread"
    }));
    await Promise.all(records.map((record) => repository.append(record)));

    const recent = await repository.listRecent();
    assert.equal(recent.length, 100);
    assert.equal(recent[0].id, "message-124");

    const updated = await repository.updateStatusAtRecentIndex(0, "read");
    assert.equal(updated.id, "message-124");
    assert.equal(updated.status, "read");

    const all = await repository.readAll();
    assert.equal(all.length, 125);
    assert.equal(all[0].id, "message-0");
    assert.equal(all[0].status, "unread");
    assert.equal(all.at(-1).status, "read");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("serializes concurrent appends and validates message updates", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-queue-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "nested", "messages.ndjson") });
    await Promise.all(Array.from({ length: 40 }, (_, index) => repository.append({ id: String(index) })));
    const messages = await repository.readAll();
    assert.equal(messages.length, 40);
    assert.deepEqual(new Set(messages.map((message) => message.id)), new Set(Array.from({ length: 40 }, (_, index) => String(index))));
    assert.equal(await repository.updateStatusAtRecentIndex(40, "read"), null);
    await assert.rejects(repository.updateStatusAtRecentIndex(0, "deleted"), /Invalid message update/);
    await assert.rejects(repository.updateStatusAtRecentIndex(0, "read", 0), /Invalid message update/);
    await assert.rejects(repository.updateStatusAtRecentIndex(0, "read", 1_001), /Invalid message update/);
    assert.throws(() => repository.listRecent(0), /limit/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("migrates legacy messages and supports stable-ID filtering and pagination", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-migration-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    await writeFile(filePath, [
      JSON.stringify({ name: "Legacy unread", status: "unread" }),
      JSON.stringify({ name: "Legacy read", status: "read" }),
      JSON.stringify({ id: "known-id", name: "Known unread", status: "unread" })
    ].join("\n") + "\n");
    const repository = createFileMessageRepository({ filePath });

    const firstPage = await repository.listPage({ limit: 1, offset: 0, status: "unread" });
    assert.equal(firstPage.total, 2);
    assert.equal(firstPage.items.length, 1);
    assert.equal(firstPage.items[0].id, "known-id");

    const secondPage = await repository.listPage({ limit: 1, offset: 1, status: "unread" });
    assert.equal(secondPage.total, 2);
    assert.ok(secondPage.items[0].id);
    assert.notEqual(secondPage.items[0].id, "known-id");

    const legacyId = secondPage.items[0].id;
    assert.equal((await repository.listPage({ limit: 10, status: "all" })).items.length, 3);
    assert.equal((await repository.listPage({ limit: 10, status: "read" })).total, 1);
    assert.equal((await repository.updateStatus(legacyId, "archived")).status, "archived");
    assert.equal((await repository.listPage({ limit: 10, status: "archived" })).total, 1);
    assert.equal(await repository.updateStatus("missing-id", "read"), null);
    assert.throws(() => repository.listPage({ limit: 101 }), /limit/);
    assert.throws(() => repository.listPage({ status: "invalid" }), /filter/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("allows only one concurrent checksum-guarded message replacement", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-replace-race-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    const original = {
      id: "original",
      name: "Original Sender",
      email: "original@example.com",
      message: "Original message",
      createdAt: "2026-01-01T00:00:00.000Z",
      status: "unread"
    };
    await repository.append(original);
    const current = await repository.readAll();
    const checksum = createHash("sha256").update(JSON.stringify(current)).digest("hex");
    const replacementA = [{ ...original, message: "Replacement A" }];
    const replacementB = [{ ...original, message: "Replacement B" }];

    const results = await Promise.allSettled([
      repository.replaceAll(replacementA, checksum),
      repository.replaceAll(replacementB, checksum)
    ]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected" && result.reason.code === "MESSAGE_CONFLICT").length, 1);
    const finalMessages = await repository.readAll();
    assert.equal(finalMessages.length, 1);
    assert.ok(["Replacement A", "Replacement B"].includes(finalMessages[0].message));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("snapshots appended messages and rejects duplicate stable IDs", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-append-safety-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    const input = { id: "stable-1", name: "Original sender" };
    const pending = repository.append(input);
    input.name = "Mutated sender";
    const stored = await pending;
    assert.equal(stored.name, "Original sender");
    assert.equal((await repository.readAll())[0].name, "Original sender");

    await assert.rejects(
      repository.append({ id: "stable-1", name: "Duplicate sender" }),
      (error) => error.code === "MESSAGE_ID_CONFLICT"
    );
    assert.throws(() => repository.append({ name: "Missing ID" }), /stable ID/);
    assert.throws(() => repository.append({ id: "bad-status", status: "deleted" }), /persistence schema/);
    assert.throws(() => repository.append({ id: "bad-email", email: 42 }), /persistence schema/);
    assert.throws(() => repository.append({ id: "bad-timestamp", createdAt: "not-a-date" }), /persistence schema/);
    assert.equal((await repository.readAll()).length, 1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("recovers an incomplete final NDJSON record without hiding earlier corruption", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-tail-recovery-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    const valid = JSON.stringify({ id: "kept", name: "Complete record" });
    await writeFile(filePath, `${valid}\n{"id":"interrupted"`, "utf8");
    const repository = createFileMessageRepository({ filePath });

    assert.deepEqual(await repository.readAll(), [{ id: "kept", name: "Complete record" }]);
    assert.equal(await readFile(filePath, "utf8"), valid + "\n");

    await writeFile(filePath, `{"id":"broken"}\n{"id":\n`, "utf8");
    await assert.rejects(repository.readAll(), SyntaxError);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("keeps a complete final record that has not yet received its newline", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-final-record-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    const record = JSON.stringify({ id: "complete-tail", name: "Complete tail" });
    await writeFile(filePath, record, "utf8");
    const repository = createFileMessageRepository({ filePath });

    assert.deepEqual(await repository.readAll(), [{ id: "complete-tail", name: "Complete tail" }]);
    assert.equal(await readFile(filePath, "utf8"), record + "\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("fails closed on invalid persisted records and duplicate stable IDs", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-invalid-store-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    const repository = createFileMessageRepository({ filePath });

    await writeFile(filePath, `${JSON.stringify({ id: "duplicate", name: "First" })}\n${JSON.stringify({ id: "duplicate", name: "Second" })}\n`);
    await assert.rejects(repository.readAll(), /IDs are duplicated/);

    await writeFile(filePath, `${JSON.stringify({ id: "valid", status: "unknown" })}\n`);
    await assert.rejects(repository.readAll(), /status is invalid/);

    await writeFile(filePath, `${JSON.stringify(["not", "a", "message"])}\n`);
    await assert.rejects(repository.readAll(), /record is invalid/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("preserves the original private snapshot before recovering an interrupted final record", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-recovery-backup-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    const complete = JSON.stringify({ id: "complete", name: "Complete record" });
    const interruptedSnapshot = `${complete}\n{"id":"interrupted"`;
    await writeFile(filePath, interruptedSnapshot, "utf8");
    const repository = createFileMessageRepository({ filePath });

    assert.deepEqual(await repository.readAll(), [{ id: "complete", name: "Complete record" }]);
    assert.equal(await readFile(filePath, "utf8"), complete + "\n");

    const recoveryFiles = (await readdir(directory)).filter((name) => name.startsWith("messages.ndjson.recovery-"));
    assert.equal(recoveryFiles.length, 1);
    const recoveryPath = join(directory, recoveryFiles[0]);
    assert.equal(await readFile(recoveryPath, "utf8"), interruptedSnapshot);
    if (process.platform !== "win32") {
      assert.equal((await stat(recoveryPath)).mode & 0o777, 0o600);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("tightens permissions on an existing message store before exposing its records", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-private-mode-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    const record = JSON.stringify({ id: "private-message", name: "Private sender" });
    await writeFile(filePath, record + "\n", { encoding: "utf8", mode: 0o600 });
    if (process.platform !== "win32") {
      await chmod(filePath, 0o644);
      assert.equal((await stat(filePath)).mode & 0o777, 0o644);
    }

    const repository = createFileMessageRepository({ filePath });
    assert.deepEqual(await repository.readAll(), [{ id: "private-message", name: "Private sender" }]);
    if (process.platform !== "win32") {
      assert.equal((await stat(filePath)).mode & 0o777, 0o600);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("restricts legacy message-store permissions before parsing a corrupt snapshot", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-private-corrupt-"));
  try {
    const filePath = join(directory, "messages.ndjson");
    await writeFile(filePath, "{ invalid", "utf8");
    if (process.platform !== "win32") {
      await chmod(filePath, 0o644);
      const repository = createFileMessageRepository({ filePath });
      await assert.rejects(repository.readAll(), SyntaxError);
      assert.equal((await stat(filePath)).mode & 0o777, 0o600);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
