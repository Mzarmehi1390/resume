import test from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaultProfile, defaultSite } from "../src/config/default-content.js";
import { createFileContentBackupManager } from "../src/infrastructure/persistence/file-content-backup.js";
import { createFileContentRepository } from "../src/infrastructure/persistence/file-content-repository.js";

function createRepository(directory) {
  return createFileContentRepository({
    stateFile: join(directory, "content-state.json"),
    profileFile: join(directory, "profile.json"),
    siteFile: join(directory, "site.json"),
    defaultProfile,
    defaultSite
  });
}

test("creates checksummed backups and restores only after a valid dry run", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-backup-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    const manager = createFileContentBackupManager({ directory: join(directory, "backups"), contentRepository: repository });
    const backup = await manager.create();
    if (process.platform !== "win32") {
      assert.equal((await stat(join(directory, "backups"))).mode & 0o777, 0o700);
      assert.equal((await stat(join(directory, "backups", backup.id))).mode & 0o777, 0o600);
    }
    assert.equal(backup.revision, initial.revision);
    if (process.platform !== "win32") {
      await chmod(join(directory, "backups"), 0o755);
      await chmod(join(directory, "backups", backup.id), 0o644);
      assert.equal((await manager.list()).length, 1);
      assert.equal((await stat(join(directory, "backups"))).mode & 0o777, 0o700);
      assert.equal((await stat(join(directory, "backups", backup.id))).mode & 0o777, 0o600);
    } else {
      assert.equal((await manager.list()).length, 1);
    }

    const changed = { ...initial.site, settings: { ...initial.site.settings, tagline: "Changed after backup" } };
    const updated = await repository.saveSite(changed, initial.revision);
    const preview = await manager.restore(backup.id, { dryRun: true, expectedRevision: updated.revision });
    assert.equal(preview.valid, true);
    assert.equal(preview.dryRun, true);
    assert.equal(preview.changes.site, true);
    assert.equal(repository.get().site.settings.tagline, "Changed after backup");

    const restored = await manager.restore(backup.id, { dryRun: false, expectedRevision: updated.revision });
    assert.equal(restored.restored, true);
    assert.equal(repository.get().site.settings.tagline, initial.site.settings.tagline);
    assert.equal(repository.get().revision, updated.revision + 1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects tampered backups and refuses to restore future schema versions", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-backup-invalid-"));
  try {
    const repository = createRepository(directory);
    await repository.load();
    const backupDirectory = join(directory, "backups");
    const manager = createFileContentBackupManager({ directory: backupDirectory, contentRepository: repository });
    const backup = await manager.create();
    const backupPath = join(backupDirectory, backup.id);
    const original = JSON.parse(await readFile(backupPath, "utf8"));
    await writeFile(backupPath, JSON.stringify({ ...original, profile: { ...original.profile, name: "Tampered" } }));
    await assert.rejects(manager.restore(backup.id, { dryRun: true }), (error) => error.code === "BACKUP_INVALID");

    const names = await readdir(backupDirectory);
    assert.equal(names.length, 1);
    const future = { ...original, schemaVersion: 999 };
    await writeFile(backupPath, JSON.stringify(future));
    assert.deepEqual(await manager.list(), [{ id: backup.id, valid: false }]);
    await writeFile(backupPath, "{ malformed json");
    await assert.rejects(manager.restore(backup.id, { dryRun: true }), (error) => error.code === "BACKUP_INVALID");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects stale revisions during restore", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-backup-conflict-"));
  try {
    const repository = createRepository(directory);
    const initial = await repository.load();
    const manager = createFileContentBackupManager({ directory: join(directory, "backups"), contentRepository: repository });
    const backup = await manager.create();
    await repository.saveSite({ ...initial.site, settings: { ...initial.site.settings, tagline: "New" } }, initial.revision);
    await assert.rejects(
      manager.restore(backup.id, { dryRun: false, expectedRevision: initial.revision }),
      (error) => error.code === "REVISION_CONFLICT"
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});


test("fails closed when private content-backup directory creation is unavailable", async () => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-backup-permissions-"));
  try {
    const repository = createRepository(directory);
    await repository.load();
    const backupDirectory = join(directory, "backups");
    await writeFile(backupDirectory, "not a directory", "utf8");
    const manager = createFileContentBackupManager({ directory: backupDirectory, contentRepository: repository });
    await assert.rejects(manager.create(), (error) => ["EEXIST", "ENOTDIR"].includes(error.code));
    assert.equal((await repository.get()).revision, 1);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
