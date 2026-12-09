/**
 * A sliding-window rate limiter, in memory, per process.
 *
 * The original platform kept separate limiter instances for login and contact
 * traffic; this keeps that separation with named buckets. It is deliberately not
 * a multi-replica solution — one server process is the supported topology, and
 * the README says how to move to Redis when that changes.
 */

interface Bucket {
  hits: number[];
  lastSeen: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

export interface RateLimitOptions {
  readonly limit: number;
  readonly windowMs: number;
}

export const loginLimit: RateLimitOptions = { limit: 8, windowMs: 10 * 60_000 };
export const contactLimit: RateLimitOptions = { limit: 5, windowMs: 10 * 60_000 };

export function rateLimit(
  name: string,
  key: string,
  { limit, windowMs }: RateLimitOptions,
): RateLimitResult {
  const now = Date.now();
  const id = `${name}:${key}`;
  const bucket = buckets.get(id) ?? { hits: [], lastSeen: now };

  bucket.hits = bucket.hits.filter((timestamp) => now - timestamp < windowMs);
  bucket.lastSeen = now;

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    buckets.set(id, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }

  bucket.hits.push(now);
  buckets.set(id, bucket);

  if (buckets.size > MAX_BUCKETS) {
    const oldest = [...buckets.entries()].sort((a, b) => a[1].lastSeen - b[1].lastSeen)[0];
    if (oldest) buckets.delete(oldest[0]);
  }

  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.hits.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimit(name: string, key: string): void {
  buckets.delete(`${name}:${key}`);
}
