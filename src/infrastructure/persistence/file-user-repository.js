import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { isValidRole } from "../../domain/roles.js";
import { isValidEmail, normalizeEmail } from "../../domain/identity.js";
import { parsePasswordHash } from "../security/passwords.js";

export const USERS_SCHEMA_VERSION = 1;
export const MAX_USERS = 10_000;
const STATUSES = ["active", "disabled"];
const MUTABLE_FIELDS = new Set(["name", "email", "role", "status", "passwordHash", "lastLoginAt"]);

export { isValidEmail, normalizeEmail };

export function validUserRecord(user) {
  return Boolean(user) && typeof user === "object" && !Array.isArray(user)
    && typeof user.id === "string" && user.id.length > 0 && user.id.length <= 100
    && isValidEmail(user.email)
    && normalizeEmail(user.email) === user.email
    && typeof user.name === "string" && user.name.trim().length > 0 && user.name.length <= 120
    && isValidRole(user.role)
    && STATUSES.includes(user.status)
    && typeof user.passwordHash === "string" && Boolean(parsePasswordHash(user.passwordHash))
    && typeof user.createdAt === "string" && Number.isFinite(Date.parse(user.createdAt))
    && typeof user.updatedAt === "string" && Number.isFinite(Date.parse(user.updatedAt))
    && (user.lastLoginAt === undefined || user.lastLoginAt === null ||
      (typeof user.lastLoginAt === "string" && Number.isFinite(Date.parse(user.lastLoginAt))));
}

/**
 * File-backed user store.
 *
 * Writes are serialized and atomic (temp file + rename, mode 0600). The whole
 * document is validated on load; a corrupt store fails closed instead of being
 * replaced with an empty user list (which would silently disable every account).
 */
export function createFileUserRepository({ filePath, now = () => new Date().toISOString() }) {
  if (typeof filePath !== "string" || !filePath) throw new TypeError("filePath is required");
  if (typeof now !== "function") throw new TypeError("now must be a function");

  let state = { schemaVersion: USERS_SCHEMA_VERSION, revision: 1, users: [] };
  let queue = Promise.resolve();

  function serialize(operation) {
    const result = queue.then(operation, operation);
    queue = result.catch(() => {});
    return result;
  }

  async function persist(nextState) {
    await mkdir(dirname(filePath), { recursive: true });
    const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, `${JSON.stringify(nextState, null, 2)}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
      await rename(temporaryPath, filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  function assertUnique(users, candidate) {
    if (users.some((user) => user.id === candidate.id)) {
      throw Object.assign(new Error("User ID already exists"), { code: "USER_ID_CONFLICT" });
    }
    if (users.some((user) => normalizeEmail(user.email) === normalizeEmail(candidate.email))) {
      throw Object.assign(new Error("Email is already registered"), { code: "EMAIL_CONFLICT" });
    }
  }

  function cloneUsers() {
    return state.users.map((user) => ({ ...user }));
  }

  return Object.freeze({
    load: () => serialize(async () => {
      let saved;
      try {
        await chmod(filePath, 0o600);
        saved = JSON.parse(await readFile(filePath, "utf8"));
      } catch (error) {
        if (error.code === "ENOENT") return { schemaVersion: USERS_SCHEMA_VERSION, revision: state.revision, users: [] };
        throw error;
      }
      if (!saved || saved.schemaVersion !== USERS_SCHEMA_VERSION ||
          !Number.isSafeInteger(saved.revision) || saved.revision < 1 ||
          !Array.isArray(saved.users) || saved.users.length > MAX_USERS) {
        throw new Error("Persisted user store is invalid; refusing to overwrite it");
      }
      const ids = new Set();
      const emails = new Set();
      for (const user of saved.users) {
        if (!validUserRecord(user)) throw new Error("Persisted user record is invalid; refusing to overwrite it");
        if (ids.has(user.id)) throw new Error("Persisted user IDs are duplicated; refusing to overwrite it");
        if (emails.has(user.email)) throw new Error("Persisted user emails are duplicated; refusing to overwrite it");
        ids.add(user.id);
        emails.add(user.email);
      }
      state = { schemaVersion: USERS_SCHEMA_VERSION, revision: saved.revision, users: saved.users };
      return { schemaVersion: state.schemaVersion, revision: state.revision, users: cloneUsers() };
    }),

    getRevision: () => state.revision,
    count: () => state.users.length,
    all: () => cloneUsers(),

    replaceAll: (users, expectedRevision = state.revision) => serialize(async () => {
      if (!Array.isArray(users) || users.length > MAX_USERS) throw new TypeError("Invalid replacement user list");
      if (expectedRevision !== state.revision) throw Object.assign(new Error("User store changed during migration"), { code: "USER_STORE_CONFLICT" });
      try {
        const persisted = JSON.parse(await readFile(filePath, "utf8"));
        if (persisted.revision !== expectedRevision) throw Object.assign(new Error("User store changed during migration"), { code: "USER_STORE_CONFLICT" });
      } catch (error) {
        if (error.code !== "ENOENT" || state.users.length > 0) throw error;
      }
      const ids = new Set();
      const emails = new Set();
      const normalized = users.map((user) => ({ ...user, email: normalizeEmail(user.email) }));
      for (const user of normalized) {
        if (!validUserRecord(user)) throw new TypeError("Invalid replacement user record");
        if (ids.has(user.id)) throw new TypeError("Replacement user IDs are duplicated");
        if (emails.has(user.email)) throw new TypeError("Replacement user emails are duplicated");
        ids.add(user.id);
        emails.add(user.email);
      }
      const nextState = { schemaVersion: USERS_SCHEMA_VERSION, revision: state.revision + 1, users: normalized };
      await persist(nextState);
      state = nextState;
      return cloneUsers();
    }),
    countActiveAdmins: () => state.users.filter((user) => user.role === "admin" && user.status === "active").length,

    list: ({ limit = 50, offset = 0, q = "", role = "all", status = "all" } = {}) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new RangeError("limit must be between 1 and 200");
      if (!Number.isInteger(offset) || offset < 0) throw new RangeError("offset must be a non-negative integer");
      if (!["all", ...STATUSES].includes(status)) throw new TypeError("Invalid user status filter");
      if (role !== "all" && !isValidRole(role)) throw new TypeError("Invalid role filter");
      const needle = normalizeEmail(q);
      const filtered = [...state.users]
        .filter((user) => (role === "all" || user.role === role) && (status === "all" || user.status === status))
        .filter((user) => !needle || normalizeEmail(user.email).includes(needle) || user.name.toLowerCase().includes(needle))
        .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
      return {
        items: filtered.slice(offset, offset + limit).map((user) => ({ ...user })),
        total: filtered.length,
        limit,
        offset
      };
    },

    findById: (id) => {
      const user = state.users.find((entry) => entry.id === id);
      return user ? { ...user } : null;
    },

    findByEmail: (email) => {
      const normalized = normalizeEmail(email);
      const user = normalized ? state.users.find((entry) => entry.email === normalized) : null;
      return user ? { ...user } : null;
    },

    create: (user) => serialize(async () => {
      if (!user || typeof user !== "object" || Array.isArray(user)) throw new TypeError("Invalid user record");
      const candidate = { ...user, email: normalizeEmail(user.email) };
      if (!validUserRecord(candidate)) throw new TypeError("Invalid user record");
      if (state.users.length >= MAX_USERS) throw new Error("User limit reached");
      assertUnique(state.users, candidate);
      const nextState = {
        schemaVersion: USERS_SCHEMA_VERSION,
        revision: state.revision + 1,
        users: [...state.users, { ...candidate }]
      };
      await persist(nextState);
      state = nextState;
      return { ...candidate };
    }),

    update: (id, changes) => serialize(async () => {
      if (typeof id !== "string" || !id) throw new TypeError("User ID is required");
      if (!changes || typeof changes !== "object" || Array.isArray(changes)) throw new TypeError("User changes must be an object");
      for (const key of Object.keys(changes)) {
        if (!MUTABLE_FIELDS.has(key)) throw new TypeError(`User field ${key} is not updatable`);
      }
      const index = state.users.findIndex((user) => user.id === id);
      if (index < 0) return null;
      const candidate = {
        ...state.users[index],
        ...changes,
        email: changes.email === undefined ? state.users[index].email : normalizeEmail(changes.email),
        updatedAt: now()
      };
      if (!validUserRecord(candidate)) throw new TypeError("Invalid user record");
      const others = state.users.filter((user) => user.id !== id);
      if (others.some((user) => normalizeEmail(user.email) === candidate.email)) {
        throw Object.assign(new Error("Email is already registered"), { code: "EMAIL_CONFLICT" });
      }
      const users = [...state.users];
      users[index] = candidate;
      const nextState = { schemaVersion: USERS_SCHEMA_VERSION, revision: state.revision + 1, users };
      await persist(nextState);
      state = nextState;
      return { ...candidate };
    }),

    remove: (id) => serialize(async () => {
      const index = state.users.findIndex((user) => user.id === id);
      if (index < 0) return false;
      const users = state.users.filter((user) => user.id !== id);
      const nextState = { schemaVersion: USERS_SCHEMA_VERSION, revision: state.revision + 1, users };
      await persist(nextState);
      state = nextState;
      return true;
    })
  });
}
