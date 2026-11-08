import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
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
    await assert.rejects(repository.listRecent(0), /limit/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
