/**
 * Only the site owner is a runtime role. Legacy role names remain parseable
 * solely so old user/session stores can be backed up and safely migrated.
 */
export const ROLES = Object.freeze(["admin"]);
export const LEGACY_ROLES = Object.freeze(["editor", "member"]);

export const CAPABILITIES = Object.freeze({
  "content:read": Object.freeze(["admin"]),
  "content:write": Object.freeze(["admin"]),
  "messages:read": Object.freeze(["admin"]),
  "messages:write": Object.freeze(["admin"]),
  "uploads:write": Object.freeze(["admin"]),
  "stats:read": Object.freeze(["admin"]),
  "backups:manage": Object.freeze(["admin"]),
  "settings:write": Object.freeze(["admin"]),
  "notifications:self": Object.freeze(["admin"])
});

export const STAFF_ROLES = ROLES;
const ALL_CAPABILITIES = Object.freeze(Object.keys(CAPABILITIES));

export function isValidRole(role) {
  return typeof role === "string" && (ROLES.includes(role) || LEGACY_ROLES.includes(role));
}

export function isRuntimeRole(role) {
  return typeof role === "string" && ROLES.includes(role);
}

export function can(role, capability) {
  if (!isRuntimeRole(role) || !ALL_CAPABILITIES.includes(capability)) return false;
  return CAPABILITIES[capability].includes(role);
}

export function canAny(role, capabilities = []) {
  return capabilities.some((capability) => can(role, capability));
}

export function capabilitiesFor(role) {
  if (!isRuntimeRole(role)) return Object.freeze([]);
  return Object.freeze(ALL_CAPABILITIES.filter((capability) => CAPABILITIES[capability].includes(role)));
}

export function isStaff(role) {
  return isRuntimeRole(role);
}
