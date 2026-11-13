import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isValidEmail, normalizeEmail } from "../../domain/identity.js";

function ownerRecord({ email, passwordHash, name, createId, now }) {
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) {
    throw new Error("Single-owner provisioning requires a valid ADMIN_EMAIL.");
  }
  const timestamp = now();
  return {
    id: createId(),
    name: String(name || "Site administrator").trim().slice(0, 120) || "Site administrator",
    email: normalizedEmail,
    role: "admin",
    status: "active",
    passwordHash,
    createdAt: timestamp,
    updatedAt: timestamp,
    lastLoginAt: null
  };
}

async function backupUserStore(filePath, backupDirectory, now) {
  let source;
  try {
    source = await readFile(filePath);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }

  await mkdir(backupDirectory, { recursive: true, mode: 0o700 });
  // User backups contain credential hashes; never continue if private permissions cannot be enforced.
  await chmod(backupDirectory, 0o700);
  const stamp = now().replace(/[^0-9A-Za-z-]/g, "-");
  const backupPath = join(backupDirectory, `users-${stamp}-${randomUUID()}.json`);
  const temporaryPath = `${backupPath}.tmp`;
  try {
    await writeFile(temporaryPath, source, { mode: 0o600 });
    await rename(temporaryPath, backupPath);
    await chmod(backupPath, 0o600);
    const verified = await readFile(backupPath);
    if (!verified.equals(source)) throw new Error("User-store backup verification failed; migration was not applied.");
    return backupPath;
  } catch (error) {
    await rm(temporaryPath, { force: true }).catch(() => {});
    await rm(backupPath, { force: true }).catch(() => {});
    throw error;
  }
}

/**
 * Resolve exactly one active owner and archive legacy identities before pruning
 * them. Ambiguous or disabled-admin stores fail closed without mutation.
 */
export async function ensureSingleOwner({
  repository,
  usersFile,
  backupDirectory,
  adminEmail,
  explicitOwnerEmail = false,
  adminPassword,
  adminName,
  hashPassword,
  passwordOptions,
  createId = () => randomUUID(),
  now = () => new Date().toISOString()
}) {
  if (!repository || typeof repository.all !== "function" || typeof repository.replaceAll !== "function" || typeof repository.getRevision !== "function") {
    throw new TypeError("Single-owner migration requires a replaceable user repository.");
  }

  const expectedRevision = repository.getRevision();
  const users = repository.all();
  const activeAdmins = users.filter((user) => user.role === "admin" && user.status === "active");
  let owner = null;
  let newOwner = false;

  if (users.length === 0) {
    if (!adminPassword) return { status: "unconfigured", owner: null, migrated: false, backupPath: null };
    if (typeof hashPassword !== "function") throw new TypeError("Owner password hashing is required.");
    owner = ownerRecord({
      email: adminEmail,
      passwordHash: await hashPassword(adminPassword, passwordOptions),
      name: adminName,
      createId,
      now
    });
    newOwner = true;
  } else if (activeAdmins.length === 1) {
    owner = activeAdmins[0];
  } else if (activeAdmins.length > 1) {
    const configuredEmail = explicitOwnerEmail ? normalizeEmail(adminEmail) : "";
    const matches = activeAdmins.filter((user) => user.email === configuredEmail);
    if (matches.length !== 1) {
      throw new Error("Multiple active administrators exist. Set ADMIN_EMAIL explicitly to the one account that must remain the site owner; no user data was changed.");
    }
    owner = matches[0];
  } else if (users.some((user) => user.role === "admin")) {
    throw new Error("No active administrator exists in the user store. Enable the intended owner account through a verified recovery process; no user data was changed.");
  } else {
    const configuredEmail = normalizeEmail(adminEmail);
    if (users.some((user) => user.email === configuredEmail)) {
      throw new Error("ADMIN_EMAIL is already used by a legacy non-owner account. Choose a different owner e-mail explicitly; no user data was changed.");
    }
    if (!adminPassword) {
      throw new Error("Legacy member/editor accounts exist but no active owner is configured. Set ADMIN_EMAIL and ADMIN_PASSWORD to provision a separate owner; no user data was changed.");
    }
    if (typeof hashPassword !== "function") throw new TypeError("Owner password hashing is required.");
    owner = ownerRecord({
      email: adminEmail,
      passwordHash: await hashPassword(adminPassword, passwordOptions),
      name: adminName,
      createId,
      now
    });
    newOwner = true;
  }

  const alreadySoleOwner = users.length === 1 && users[0].id === owner.id;
  if (alreadySoleOwner) {
    return { status: "ready", owner: { ...owner }, migrated: false, backupPath: null };
  }

  const backupPath = await backupUserStore(usersFile, backupDirectory, now);
  if (users.length > 0 && !backupPath) {
    throw new Error("Existing user records were found but the user-store backup could not be created; migration was not applied.");
  }
  await repository.replaceAll([owner], expectedRevision);
  return {
    status: "ready",
    owner: { ...owner },
    migrated: users.length > 0,
    created: newOwner,
    backupPath
  };
}
