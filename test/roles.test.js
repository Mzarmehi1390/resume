import test from "node:test";
import assert from "node:assert/strict";
import { ROLES, capabilitiesFor, can, canAny, isStaff, isValidRole } from "../src/domain/roles.js";

test("recognizes only the declared roles", () => {
  assert.deepEqual([...ROLES], ["admin", "editor", "member"]);
  assert.equal(isValidRole("admin"), true);
  assert.equal(isValidRole("member"), true);
  assert.equal(isValidRole("owner"), false);
  assert.equal(isValidRole(null), false);
});

test("grants capabilities according to the explicit matrix", () => {
  assert.equal(can("admin", "users:manage"), true);
  assert.equal(can("admin", "content:publish"), true);
  assert.equal(can("editor", "content:publish"), false);
  assert.equal(can("editor", "users:manage"), false);
  assert.equal(can("editor", "content:write"), true);
  assert.equal(can("member", "content:write"), false);
  assert.equal(can("member", "profile:self"), true);
  assert.equal(can("admin", "unknown:capability"), false);
  assert.equal(can("nobody", "content:read"), false);
});

test("exposes the capability list for a role", () => {
  assert.deepEqual(capabilitiesFor("admin"), [
    "content:read", "content:write", "content:publish", "messages:read", "messages:write", "uploads:write",
    "stats:read", "backups:manage", "users:manage", "settings:write", "notifications:self", "profile:self"
  ]);
  assert.deepEqual(capabilitiesFor("member"), ["uploads:write", "notifications:self", "profile:self"]);
  assert.deepEqual(capabilitiesFor("unknown"), []);
});

test("supports any-of checks and staff detection", () => {
  assert.equal(canAny("editor", ["users:manage", "content:write"]), true);
  assert.equal(canAny("member", ["users:manage", "content:write"]), false);
  assert.equal(canAny("admin", []), false);
  assert.equal(isStaff("editor"), true);
  assert.equal(isStaff("member"), false);
});
