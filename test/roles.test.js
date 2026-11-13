import test from "node:test";
import assert from "node:assert/strict";
import { ROLES, LEGACY_ROLES, capabilitiesFor, can, canAny, isRuntimeRole, isValidRole } from "../src/domain/roles.js";

test("recognizes only admin as a runtime role while parsing legacy identities for migration", () => {
  assert.deepEqual([...ROLES], ["admin"]);
  assert.deepEqual([...LEGACY_ROLES], ["editor", "member"]);
  assert.equal(isRuntimeRole("admin"), true);
  assert.equal(isRuntimeRole("editor"), false);
  assert.equal(isRuntimeRole("member"), false);
  assert.equal(isValidRole("editor"), true);
  assert.equal(isValidRole("member"), true);
  assert.equal(isValidRole("owner"), false);
  assert.equal(isValidRole(null), false);
});

test("grants every runtime capability exclusively to the owner", () => {
  assert.equal(can("admin", "content:write"), true);
  assert.equal(can("admin", "settings:write"), true);
  assert.equal(can("editor", "content:write"), false);
  assert.equal(can("member", "uploads:write"), false);
  assert.equal(can("admin", "users:manage"), false);
  assert.equal(can("admin", "profile:self"), false);
  assert.equal(can("admin", "unknown:capability"), false);
  assert.equal(can("nobody", "content:read"), false);
});

test("exposes only owner capabilities and no legacy account capabilities", () => {
  assert.deepEqual(capabilitiesFor("admin"), [
    "content:read", "content:write", "messages:read", "messages:write", "uploads:write",
    "stats:read", "backups:manage", "settings:write", "notifications:self"
  ]);
  assert.deepEqual(capabilitiesFor("editor"), []);
  assert.deepEqual(capabilitiesFor("member"), []);
  assert.deepEqual(capabilitiesFor("unknown"), []);
});

test("supports any-of checks and uses owner-only runtime role semantics", () => {
  assert.equal(canAny("editor", ["content:write"]), false);
  assert.equal(canAny("member", ["uploads:write"]), false);
  assert.equal(canAny("admin", []), false);
  assert.equal(isRuntimeRole("admin"), true);
  assert.equal(isRuntimeRole("editor"), false);
  assert.equal(isRuntimeRole("member"), false);
});
