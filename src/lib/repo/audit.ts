import 'server-only';
import { db } from '@/db';
import type { AuditEntry } from '../types';

export function audit(userId: number | null, action: string, target = '', meta: Record<string, unknown> | string = '', ipHash = '') {
  try {
    db()
      .prepare('INSERT INTO audit_log (user_id, action, target, meta, ip_hash) VALUES (?, ?, ?, ?, ?)')
      .run(userId, action, target, typeof meta === 'string' ? meta : JSON.stringify(meta), ipHash);
  } catch {
    /* auditing must never break the request */
  }
}

export function listAudit(limit = 50, offset = 0): { rows: AuditEntry[]; total: number } {
  const lim = Math.min(200, Math.max(1, Math.floor(limit) || 50));
  const off = Number.isFinite(offset) ? Math.max(0, Math.min(10_000_000, Math.floor(offset))) : 0;
  const rows = db()
    .prepare(
      `SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.id DESC LIMIT ? OFFSET ?`,
    )
    .all(lim, off) as AuditEntry[];
  const total = (db().prepare('SELECT COUNT(*) n FROM audit_log').get() as { n: number }).n;
  return { rows, total };
}

export function pruneAudit(keepDays = 180) {
  db().prepare("DELETE FROM audit_log WHERE created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now', ?)").run(`-${keepDays} days`);
}
