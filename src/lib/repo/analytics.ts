import 'server-only';
import { db } from '@/db';

export function trackView(path: string) {
  const day = new Date().toISOString().slice(0, 10);
  db()
    .prepare('INSERT INTO page_views (day, path, count) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET count = count + 1')
    .run(day, path.slice(0, 200));
}

/** Daily totals for the last `days` days, gaps filled with zero. */
export function dailyViews(days = 14) {
  const rows = db()
    .prepare(`SELECT day, SUM(count) n FROM page_views WHERE day >= date('now', ?) GROUP BY day`)
    .all(`-${days - 1} days`) as { day: string; n: number }[];
  const map = new Map(rows.map((r) => [r.day, r.n]));
  const out: { day: string; n: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    out.push({ day: d, n: map.get(d) ?? 0 });
  }
  return out;
}

export function topPaths(days = 30, limit = 8) {
  return db()
    .prepare(`SELECT path, SUM(count) n FROM page_views WHERE day >= date('now', ?) GROUP BY path ORDER BY n DESC LIMIT ?`)
    .all(`-${days - 1} days`, limit) as { path: string; n: number }[];
}

export function totalViews(days = 30) {
  return (
    db().prepare(`SELECT COALESCE(SUM(count),0) n FROM page_views WHERE day >= date('now', ?)`).get(`-${days - 1} days`) as {
      n: number;
    }
  ).n;
}
