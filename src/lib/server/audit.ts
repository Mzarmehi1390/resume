import { appendLine, readLines } from '@/lib/server/store';

/**
 * An append-only audit trail: who did what, when, from where — never a password
 * and never a session token, exactly the rule the original platform enforced.
 */

export type AuditAction =
  | 'auth.login'
  | 'auth.login.failed'
  | 'auth.login.rate-limited'
  | 'auth.logout'
  | 'contact.received'
  | 'message.status'
  | 'message.delete'
  | 'messages.exported'
  | 'messages.backup.created'
  | 'messages.backup.restored'
  | 'user.created'
  | 'user.role.changed'
  | 'content.saved';

export interface AuditEvent {
  readonly action: AuditAction;
  readonly at: string;
  readonly actor: string;
  readonly detail?: string;
}

const auditFile = 'audit.ndjson';
const MAX_EVENTS = 500;

export async function audit(
  action: AuditAction,
  actor: string,
  detail?: string,
): Promise<void> {
  const event: AuditEvent = { action, at: new Date().toISOString(), actor, detail };
  try {
    await appendLine(auditFile, event);
  } catch (error) {
    // An audit failure must never fail the request that caused it.
    console.error('[audit] could not write event', error);
  }
}

export async function recentEvents(limit = 12): Promise<AuditEvent[]> {
  const events = await readLines<AuditEvent>(auditFile);
  return events.slice(-Math.min(limit, MAX_EVENTS)).reverse();
}

/** A stable, non-reversible client fingerprint: enough to limit, not to track. */
export function clientFingerprint(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  const address = forwarded?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'unknown';
  let hash = 0;
  for (let index = 0; index < address.length; index += 1) {
    hash = (hash * 31 + address.charCodeAt(index)) | 0;
  }
  return Math.abs(hash).toString(36);
}
