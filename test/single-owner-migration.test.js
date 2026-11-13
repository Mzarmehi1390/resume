import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFileUserRepository } from "../src/infrastructure/persistence/file-user-repository.js";
import { ensureSingleOwner } from "../src/infrastructure/persistence/single-owner-migration.js";
import { hashPassword, verifyPassword } from "../src/infrastructure/security/passwords.js";

const FAST = { N: 1024, r: 8, p: 1 };
const TIME = "2026-11-13T00:00:00.000Z";

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), "single-owner-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const usersFile = join(directory, "users.json");
  const backupDirectory = join(directory, "backups");
  const repository = createFileUserRepository({ filePath: usersFile, now: () => TIME });
  await repository.load();
  let id = 0;
  const migrate = (overrides = {}) => ensureSingleOwner({
    repository,
    usersFile,
    backupDirectory,
    adminEmail: "owner@example.com",
    adminPassword: "a-strong-owner-password",
    adminName: "Site Owner",
    hashPassword,
    passwordOptions: FAST,
    createId: () => `owner-${++id}`,
    now: () => TIME,
    ...overrides
  });
  return { directory, usersFile, backupDirectory, repository, migrate };
}

async function record({ id, email, role = "member", status = "active", password = "legacy-password-value" }) {
  const timestamp = TIME;
  return {
    id,
    name: id,
    email,
    role,
    status,
    passwordHash: await hashPassword(password, FAST),
    createdAt: timestamp,
    updatedAt: timestamp,
    lastLoginAt: null
  };
}

test("fails closed on a corrupt identity store without replacing its bytes", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "single-owner-corrupt-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const usersFile = join(directory, "users.json");
  const corrupt = "{not-json";
  await writeFile(usersFile, corrupt, "utf8");
  const repository = createFileUserRepository({ filePath: usersFile });
  await assert.rejects(() => repository.load());
  assert.equal(await readFile(usersFile, "utf8"), corrupt);
});

test("provisions one owner on a genuinely empty store without a default password", async (t) => {
  const f = await fixture(t);
  const missing = await f.migrate({ adminPassword: "" });
  assert.equal(missing.status, "unconfigured");
  assert.equal(f.repository.count(), 0);

  const result = await f.migrate();
  assert.equal(result.status, "ready");
  assert.equal(result.created, true);
  assert.equal(f.repository.count(), 1);
  assert.equal(f.repository.all()[0].role, "admin");
  assert.equal(f.repository.all()[0].email, "owner@example.com");
  assert.equal(await verifyPassword("a-strong-owner-password", f.repository.all()[0].passwordHash, FAST), true);
  assert.equal(result.backupPath, null);
});

test("preserves the sole active owner's exact password hash and backs up legacy users before pruning", async (t) => {
  const f = await fixture(t);
  const owner = await record({ id: "owner-1", email: "owner@example.com", role: "admin", password: "existing-owner-password" });
  const member = await record({ id: "member-1", email: "member@example.com" });
  await f.repository.create(owner);
  await f.repository.create(member);
  const original = await readFile(f.usersFile, "utf8");

  const result = await f.migrate();
  assert.equal(result.owner.id, owner.id);
  assert.equal(result.migrated, true);
  assert.equal(f.repository.count(), 1);
  assert.equal(f.repository.all()[0].passwordHash, owner.passwordHash);
  const backup = await readFile(result.backupPath, "utf8");
  assert.equal(backup, original);
  if (process.platform !== "win32") {
    assert.equal((await stat(result.backupPath)).mode & 0o777, 0o600);
    assert.equal((await stat(f.backupDirectory)).mode & 0o777, 0o700);
  }
});

test("creates a separate owner for a legacy non-admin store and preserves the original store in backup", async (t) => {
  const f = await fixture(t);
  await f.repository.create(await record({ id: "editor-1", email: "editor@example.com", role: "editor" }));
  const original = await readFile(f.usersFile, "utf8");
  const result = await f.migrate();
  assert.equal(result.created, true);
  assert.equal(result.owner.role, "admin");
  assert.equal(f.repository.count(), 1);
  assert.equal((await readFile(result.backupPath, "utf8")), original);
});

test("fails closed when the configured owner email collides with a legacy member", async (t) => {
  const f = await fixture(t);
  await f.repository.create(await record({ id: "member-1", email: "owner@example.com" }));
  const original = await readFile(f.usersFile, "utf8");
  await assert.rejects(() => f.migrate(), /already used by a legacy non-owner/);
  assert.equal(await readFile(f.usersFile, "utf8"), original);
  assert.equal(f.repository.count(), 1);
  await assert.rejects(() => readdir(f.backupDirectory));
});

test("fails closed on multiple active admins unless ADMIN_EMAIL explicitly selects one", async (t) => {
  const f = await fixture(t);
  const first = await record({ id: "admin-1", email: "first@example.com", role: "admin" });
  const second = await record({ id: "admin-2", email: "owner@example.com", role: "admin" });
  await f.repository.create(first);
  await f.repository.create(second);
  const original = await readFile(f.usersFile, "utf8");

  await assert.rejects(() => f.migrate({ explicitOwnerEmail: false }), /Multiple active administrators/);
  assert.equal(await readFile(f.usersFile, "utf8"), original);

  const result = await f.migrate({ explicitOwnerEmail: true });
  assert.equal(result.owner.id, second.id);
  assert.equal(f.repository.count(), 1);
  assert.equal(f.repository.all()[0].passwordHash, second.passwordHash);
  assert.equal((await readFile(result.backupPath, "utf8")), original);
});

test("refuses to overwrite a user store changed after it was loaded", async (t) => {
  const f = await fixture(t);
  await f.repository.create(await record({ id: "member-1", email: "member@example.com" }));
  const changedOnDisk = JSON.parse(await readFile(f.usersFile, "utf8"));
  changedOnDisk.revision += 1;
  changedOnDisk.users[0].name = "Externally changed";
  const externalBytes = `${JSON.stringify(changedOnDisk, null, 2)}\n`;
  await writeFile(f.usersFile, externalBytes, "utf8");

  await assert.rejects(() => f.migrate(), /User store changed during migration/);
  assert.equal(await readFile(f.usersFile, "utf8"), externalBytes);
  const backups = await readdir(f.backupDirectory);
  assert.equal(backups.length, 1);
  assert.equal(await readFile(join(f.backupDirectory, backups[0]), "utf8"), externalBytes);
});

test("does not silently reactivate a disabled administrator", async (t) => {
  const f = await fixture(t);
  const disabled = await record({ id: "admin-disabled", email: "owner@example.com", role: "admin", status: "disabled" });
  await f.repository.create(disabled);
  const original = await readFile(f.usersFile, "utf8");
  await assert.rejects(() => f.migrate(), /No active administrator exists/);
  assert.equal(await readFile(f.usersFile, "utf8"), original);
  assert.equal(f.repository.findById(disabled.id).status, "disabled");
});


test("does not prune legacy identities when a private backup cannot be created", async (t) => {
  const f = await fixture(t);
  const legacy = await record({ id: "member-1", email: "member@example.com" });
  await f.repository.create(legacy);
  const original = await readFile(f.usersFile, "utf8");

  // A regular file at the backup-directory path makes secure backup creation fail.
  await writeFile(f.backupDirectory, "not a directory", "utf8");
  await assert.rejects(() => f.migrate(), /EEXIST|ENOTDIR/);

  assert.equal(await readFile(f.usersFile, "utf8"), original);
  assert.equal(f.repository.count(), 1);
  assert.equal(f.repository.all()[0].id, legacy.id);
});
