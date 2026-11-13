import test from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileMessageRepository } from "../src/infrastructure/persistence/file-message-repository.js";
import { createFileMessageBackupManager } from "../src/infrastructure/persistence/file-message-backup.js";

const message = (id, name = "Sender") => ({
  id, name, email: `${id}@example.com`, message: "A contact message",
  createdAt: "2026-01-01T10:00:00.000Z", status: "unread"
});

test("creates checksummed message backups and restores after a dry-run preview", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-backup-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    await repository.append(message("one"));
    await repository.append(message("two"));
    const manager = createFileMessageBackupManager({ directory: join(directory, "backups"), messageRepository: repository });
    const backup = await manager.create();
    if (process.platform !== "win32") {
      assert.equal((await stat(join(directory, "backups"))).mode & 0o777, 0o700);
      assert.equal((await stat(join(directory, "backups", backup.id))).mode & 0o777, 0o600);
    }
    assert.equal(backup.count, 2);
    if (process.platform !== "win32") {
      await chmod(join(directory, "backups"), 0o755);
      await chmod(join(directory, "backups", backup.id), 0o644);
      assert.equal((await manager.list())[0].valid, true);
      assert.equal((await stat(join(directory, "backups"))).mode & 0o777, 0o700);
      assert.equal((await stat(join(directory, "backups", backup.id))).mode & 0o777, 0o600);
    } else {
      assert.equal((await manager.list())[0].valid, true);
    }
    await repository.append(message("three"));
    const preview = await manager.restore(backup.id, { dryRun: true });
    assert.equal(preview.changes, true);
    assert.equal(preview.currentCount, 3);
    assert.equal(preview.nextCount, 2);
    assert.equal((await repository.readAll()).length, 3);
    const restored = await manager.restore(backup.id, { dryRun: false, expectedChecksum: preview.currentChecksum });
    assert.equal(restored.restored, true);
    assert.deepEqual((await repository.readAll()).map((item) => item.id), ["one", "two"]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("rejects tampered, malformed, unsupported and path-traversing message backups", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-backup-invalid-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    await repository.append(message("one"));
    const backupDirectory = join(directory, "backups");
    const manager = createFileMessageBackupManager({ directory: backupDirectory, messageRepository: repository });
    const backup = await manager.create();
    const file = join(backupDirectory, backup.id);
    const original = JSON.parse(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify({ ...original, messages: [message("changed")] }));
    await assert.rejects(manager.restore(backup.id), (error) => error.code === "BACKUP_INVALID");
    await writeFile(file, "{broken");
    await assert.rejects(manager.restore(backup.id), (error) => error.code === "BACKUP_INVALID");
    await assert.rejects(manager.restore("../" + backup.id), (error) => error.code === "BACKUP_NOT_FOUND");
    await writeFile(file, JSON.stringify({ ...original, schemaVersion: 99 }));
    assert.equal((await manager.list())[0].valid, false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("prevents restoring over messages changed after the preview", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-backup-conflict-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    await repository.append(message("one"));
    const manager = createFileMessageBackupManager({ directory: join(directory, "backups"), messageRepository: repository });
    const backup = await manager.create();
    const preview = await manager.restore(backup.id, { dryRun: true });
    await repository.append(message("two"));
    await assert.rejects(
      manager.restore(backup.id, { dryRun: false, expectedChecksum: preview.currentChecksum }),
      (error) => error.code === "MESSAGE_CONFLICT"
    );
    assert.equal((await repository.readAll()).length, 2);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("rejects invalid replacement data without changing stored messages", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-replace-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    await repository.append(message("one"));
    const current = await repository.readAll();
    const { createHash } = await import("node:crypto");
    const fingerprint = createHash("sha256").update(JSON.stringify(current)).digest("hex");
    await assert.rejects(repository.replaceAll([{ ...message("bad"), email: "not-an-email" }], fingerprint), /Invalid message snapshot/);
    assert.equal((await repository.readAll()).length, 1);
  } finally { await rm(directory, { recursive: true, force: true }); }
});


test("fails closed when private message-backup directory creation is unavailable", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-message-backup-permissions-"));
  try {
    const repository = createFileMessageRepository({ filePath: join(directory, "messages.ndjson") });
    await repository.append(message("one"));
    const backupDirectory = join(directory, "backups");
    await writeFile(backupDirectory, "not a directory", "utf8");
    const manager = createFileMessageBackupManager({ directory: backupDirectory, messageRepository: repository });
    await assert.rejects(manager.create(), (error) => ["EEXIST", "ENOTDIR"].includes(error.code));
    assert.deepEqual((await repository.readAll()).map((entry) => entry.id), ["one"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
