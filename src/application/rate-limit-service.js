export function createRateLimitService({ windowMs, now = Date.now }) {
  if (!Number.isFinite(windowMs) || windowMs <= 0 || typeof now !== "function") {
    throw new TypeError("Rate limit service requires a positive window and clock");
  }

  const entries = new Map();

  function activeEntries(key, at = now()) {
    const active = (entries.get(key) || []).filter((timestamp) =>
      Number.isFinite(timestamp) && timestamp <= at && at - timestamp < windowMs
    );
    if (active.length) entries.set(key, active);
    else entries.delete(key);
    return active;
  }

  return Object.freeze({
    count(key, at = now()) {
      return activeEntries(key, at).length;
    },

    isLimited(key, limit, at = now()) {
      if (!Number.isInteger(limit) || limit < 1) throw new TypeError("Rate limit must be a positive integer");
      return activeEntries(key, at).length >= limit;
    },

    record(key, at = now()) {
      if (typeof key !== "string" || !key) throw new TypeError("Rate limit key is required");
      const active = activeEntries(key, at);
      entries.set(key, [...active, at]);
      return active.length + 1;
    },

    clear(key) {
      return entries.delete(key);
    },

    pruneExpired(at = now()) {
      let removed = 0;
      for (const key of entries.keys()) {
        if (!activeEntries(key, at).length) removed += 1;
      }
      return removed;
    },

    size() {
      return entries.size;
    }
  });
}
