/**
 * Role model and capability matrix.
 *
 * Roles are hierarchical in practice (admin > editor > member) but permissions
 * are declared explicitly rather than derived, so adding a role cannot silently
 * grant access to an existing capability.
 */
export const ROLES = Object.freeze(["admin", "editor", "member"]);

export const CAPABILITIES = Object.freeze({
  "content:read": Object.freeze(["admin", "editor"]),
  "content:write": Object.freeze(["admin", "editor"]),
  "content:publish": Object.freeze(["admin"]),
  "messages:read": Object.freeze(["admin", "editor"]),
  "messages:write": Object.freeze(["admin", "editor"]),
  "uploads:write": Object.freeze(["admin", "editor", "member"]),
  "stats:read": Object.freeze(["admin", "editor"]),
  "backups:manage": Object.freeze(["admin"]),
  "users:manage": Object.freeze(["admin"]),
  "settings:write": Object.freeze(["admin"]),
  "notifications:self": Object.freeze(["admin", "editor", "member"]),
  "profile:self": Object.freeze(["admin", "editor", "member"])
});

export const STAFF_ROLES = Object.freeze(["admin", "editor"]);

const ALL_CAPABILITIES = Object.freeze(Object.keys(CAPABILITIES));

export function isValidRole(role) {
  return typeof role === "string" && ROLES.includes(role);
}

export function can(role, capability) {
  if (!isValidRole(role) || !ALL_CAPABILITIES.includes(capability)) return false;
  return CAPABILITIES[capability].includes(role);
}

export function canAny(role, capabilities = []) {
  return capabilities.some((capability) => can(role, capability));
}

export function capabilitiesFor(role) {
  if (!isValidRole(role)) return Object.freeze([]);
  return Object.freeze(ALL_CAPABILITIES.filter((capability) => CAPABILITIES[capability].includes(role)));
}

export function isStaff(role) {
  return isValidRole(role) && STAFF_ROLES.includes(role);
}
