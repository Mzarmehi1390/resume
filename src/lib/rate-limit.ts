import 'server-only';
import { db } from '@/db';

/**
 * Fixed-window limiter stored in SQLite so limits survive restarts and are
 * shared by every process using the same database.
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const t = Date.now();
  const row = db()
    .prepare(
      `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN rate_limits.reset_at < ? THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at < ? THEN excluded.reset_at ELSE rate_limits.reset_at END
       RETURNING count`,
    )
    .get(key, t + windowMs, t, t) as { count: number };
  // Drop expired buckets now and then so the table cannot grow without bound.
  if (Math.random() < 0.02) db().prepare('DELETE FROM rate_limits WHERE reset_at < ?').run(t);
  return row.count <= limit;
}
