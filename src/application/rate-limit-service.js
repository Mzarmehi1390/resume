export function createRateLimitService({ windowMs, now = Date.now, maxEntries = 10_000, maxEventsPerKey = 1_000 }) {
  if (!Number.isSafeInteger(windowMs) || windowMs <= 0 || typeof now !== "function" ||
      !Number.isSafeInteger(maxEntries) || maxEntries < 1 ||
      !Number.isSafeInteger(maxEventsPerKey) || maxEventsPerKey < 1) {
    throw new TypeError("Rate limit service requires positive limits, a positive window, and a clock");
  }

  const entries = new Map();

  function validateKey(key) {
    if (typeof key !== "string" || !key || key.length > 256) {
      throw new TypeError("Rate limit key must be a non-empty string of at most 256 characters");
    }
  }

  function validateTime(at) {
    if (!Number.isSafeInteger(at) || at < 0) {
      throw new TypeError("Rate limit timestamp must be a valid non-negative integer");
    }
  }

  function activeEntries(key, at = now()) {
    validateTime(at);
    const active = (entries.get(key) || []).filter((timestamp) =>
      Number.isSafeInteger(timestamp) && timestamp <= at && at - timestamp < windowMs
    );
    if (active.length) {
      entries.delete(key);
      entries.set(key, active);
    } else {
      entries.delete(key);
    }
    return active;
  }

  function ensureCapacity(key) {
    if (entries.has(key)) return;
    while (entries.size >= maxEntries) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey === undefined) break;
      entries.delete(oldestKey);
    }
  }

  return Object.freeze({
    count(key, at = now()) {
      validateKey(key);
      return activeEntries(key, at).length;
    },

    isLimited(key, limit, at = now()) {
      validateKey(key);
      if (!Number.isSafeInteger(limit) || limit < 1) {
        throw new TypeError("Rate limit must be a positive integer");
      }
      return activeEntries(key, at).length >= limit;
    },

    record(key, at = now()) {
      validateKey(key);
      validateTime(at);
      const active = activeEntries(key, at);
      ensureCapacity(key);
      const next = [...active, at].slice(-maxEventsPerKey);
      entries.delete(key);
      entries.set(key, next);
      return next.length;
    },

    clear(key) {
      validateKey(key);
      return entries.delete(key);
    },

    pruneExpired(at = now()) {
      validateTime(at);
      let removed = 0;
      for (const key of [...entries.keys()]) {
        if (!activeEntries(key, at).length) removed += 1;
      }
      return removed;
    },

    size() {
      return entries.size;
    }
  });
}
