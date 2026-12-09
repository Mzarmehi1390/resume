import Link from 'next/link';
import { redirect } from 'next/navigation';

import {
  changeManagedAccountRoleAction,
  createManagedAccountAction,
  createMessageBackupAction,
  deleteMessageAction,
  previewMessageRestoreAction,
  restoreMessageBackupAction,
  saveContentAction,
  updateMessageStatusAction,
} from '@/lib/actions/admin';
import { logoutAction } from '@/lib/actions/auth';
import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { getContent, getSnapshotForAdmin } from '@/lib/content';
import { adminLabels } from '@/lib/i18n';
import { recentEvents } from '@/lib/server/audit';
import { listAccounts, currentUser } from '@/lib/server/auth';
import { currentRevision } from '@/lib/actions/admin';
import { can } from '@/types/content';
import {
  listMessageBackups,
  messageStats,
  previewMessageRestore,
  readMessages,
} from '@/lib/server/store';

export const dynamic = 'force-dynamic';

const statusNote: Record<string, string> = {
  saved: 'saved',
  conflict: 'conflict',
  'invalid-json': 'invalidJson',
  invalid: 'invalidJson',
  forbidden: 'forbidden',
  deleted: 'saved',
  updated: 'saved',
  'backup-created': 'backupCreated',
  'backup-failed': 'backupFailed',
  'restore-completed': 'restoreCompleted',
  'restore-conflict': 'restoreConflict',
  'restore-invalid': 'restoreInvalid',
  'user-created': 'userCreated',
  'user-exists': 'userExists',
  'user-invalid': 'userInvalid',
  'user-missing': 'userMissing',
  'role-updated': 'roleUpdated',
  'last-admin': 'lastAdmin',
  'self-role': 'selfRole',
};

/** The panel. Server-rendered, capability-checked on every request. */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: { status?: string; restore?: string; checksum?: string };
}) {
  const user = await currentUser();
  if (!user) redirect('/login');

  const canReadMessages = can(user.role, 'messages:read');
  const canWriteMessages = can(user.role, 'messages:write');
  const canWriteContent = can(user.role, 'content:write');
  const canManageUsers = can(user.role, 'users:manage');
  const labels = adminLabels('fa');
  const t = (await getContent('fa')).site;
  const [messages, accounts, events, snapshot, meta, backups] = await Promise.all([
    canReadMessages ? readMessages() : Promise.resolve([]),
    canManageUsers ? listAccounts() : Promise.resolve([]),
    canManageUsers ? recentEvents(8) : Promise.resolve([]),
    getSnapshotForAdmin(),
    currentRevision(),
    canWriteMessages ? listMessageBackups() : Promise.resolve([]),
  ]);
  const stats = messageStats(messages);
  let restorePreview: Awaited<ReturnType<typeof previewMessageRestore>> | null = null;
  let restorePreviewIsStale = false;
  if (canWriteMessages && searchParams.restore && searchParams.checksum) {
    try {
      restorePreview = await previewMessageRestore(searchParams.restore);
      restorePreviewIsStale = restorePreview.currentChecksum !== searchParams.checksum;
    } catch {
      // Invalid or missing backup IDs are handled by the status message.
    }
  }
  const noteKey = searchParams.status ? statusNote[searchParams.status] : undefined;
  const note = noteKey ? labels[noteKey as keyof typeof labels] : null;

  return (
    <main id="main" className="px-4 pb-16 pt-8 sm:px-6">
      <div className="mx-auto w-full max-w-content">
        <div className="glass glass-lens flex flex-wrap items-center justify-between gap-3 rounded-full px-4 py-2.5">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-full border border-[var(--glass-border)] bg-[rgba(138,212,255,0.2)] text-[0.6875rem] font-semibold text-ink">
              {user.name.slice(0, 2)}
            </span>
            <div>
              <p className="text-sm font-medium text-ink">{user.name}</p>
              <p className="text-[0.6875rem] text-faint" dir="ltr">
                {user.email} · {user.role}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="text-xs font-medium text-muted hover:text-ink">
              {t.settings.siteName}
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-muted transition hover:border-[var(--line-strong)] hover:text-ink"
              >
                {labels.logout}
              </button>
            </form>
          </div>
        </div>

        <h1 className="mt-8 text-2xl font-semibold tracking-tight text-ink">{labels.title}</h1>

        {note ? (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-[var(--glass-border)] bg-white/[0.05] px-4 py-3 text-xs text-ink"
          >
            {note}
          </p>
        ) : null}

        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { label: labels.newMessages, value: stats.unread },
            { label: labels.totalMessages, value: stats.total },
            { label: labels.archived, value: stats.archived },
          ].map((item) => (
            <div key={item.label} className="glass rounded-2xl p-5">
              <dt className="text-[0.6875rem] uppercase tracking-[0.14em] text-faint">{item.label}</dt>
              <dd className="mt-1 text-2xl font-semibold text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>

        {canReadMessages ? (
          <section aria-labelledby="messages-heading" className="mt-10">
            <h2 id="messages-heading" className="text-lg font-semibold text-ink">
            {labels.messages}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href="/api/admin/messages/export"
              className="rounded-full border border-line px-3.5 py-2 text-xs font-medium text-muted transition hover:text-ink"
            >
              {labels.exportMessages}
            </a>
            {canWriteMessages ? (
              <form action={createMessageBackupAction}>
                <button
                  type="submit"
                  className="rounded-full border border-line px-3.5 py-2 text-xs font-medium text-muted transition hover:text-ink"
                >
                  {labels.createBackup}
                </button>
              </form>
            ) : null}
          </div>

          {messages.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{labels.empty}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {messages.map((message) => (
                <li key={message.id}>
                  <GlassCard className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{message.name}</p>
                        <p className="text-[0.6875rem] text-faint" dir="ltr">
                          {message.email}
                        </p>
                      </div>
                      <p className="text-[0.6875rem] text-faint" dir="ltr">
                        {new Date(message.createdAt).toLocaleString('fa-IR')}
                      </p>
                    </div>

                    {message.subject ? (
                      <p className="mt-3 text-sm font-medium text-ink">{message.subject}</p>
                    ) : null}
                    <p className="mt-2 whitespace-pre-line text-[0.8125rem] leading-relaxed text-muted">
                      {message.message}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="chip">{message.status}</span>
                      <a
                        href={`mailto:${message.email}`}
                        className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:text-ink"
                      >
                        {labels.reply}
                      </a>
                      {message.status !== 'read' ? (
                        <form action={updateMessageStatusAction}>
                          <input type="hidden" name="id" value={message.id} />
                          <input type="hidden" name="status" value="read" />
                          <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:text-ink">
                            {labels.markRead}
                          </button>
                        </form>
                      ) : null}
                      {message.status !== 'archived' ? (
                        <form action={updateMessageStatusAction}>
                          <input type="hidden" name="id" value={message.id} />
                          <input type="hidden" name="status" value="archived" />
                          <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted transition hover:text-ink">
                            {labels.archive}
                          </button>
                        </form>
                      ) : null}
                      <form action={deleteMessageAction}>
                        <input type="hidden" name="id" value={message.id} />
                        <button
                          type="submit"
                          className="rounded-full border border-[rgba(255,150,150,0.35)] px-3 py-1.5 text-xs font-medium text-[#ffb3b3] transition hover:bg-[rgba(255,120,120,0.1)]"
                        >
                          {labels.delete}
                        </button>
                      </form>
                    </div>
                  </GlassCard>
                </li>
              ))}
            </ul>
          )}

          {canWriteMessages ? (
            <section aria-labelledby="backups-heading" className="mt-8">
              <h3 id="backups-heading" className="text-base font-semibold text-ink">
                {labels.backups}
              </h3>
              {restorePreview ? (
                <GlassCard className="mt-3 p-4">
                  <p className="text-sm font-medium text-ink">{labels.restorePreview}</p>
                  <p className="mt-1 text-xs text-muted">{labels.restoreWarning}</p>
                  <p className="mt-2 text-xs text-faint">
                    {labels.currentCount}: {restorePreview.currentCount} · {labels.restoredCount}: {restorePreview.backupCount}
                  </p>
                  {restorePreviewIsStale ? (
                    <p role="status" className="mt-3 text-xs text-[#ffb3b3]">
                      {labels.restoreConflict}
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <form action={restoreMessageBackupAction}>
                        <input type="hidden" name="backupId" value={restorePreview.id} />
                        <input type="hidden" name="checksum" value={restorePreview.currentChecksum} />
                        <button
                          type="submit"
                          className="rounded-full border border-[rgba(255,150,150,0.35)] px-3.5 py-2 text-xs font-medium text-[#ffb3b3] transition hover:bg-[rgba(255,120,120,0.1)]"
                        >
                          {labels.confirmRestore}
                        </button>
                      </form>
                      <Link href="/admin" className="rounded-full border border-line px-3.5 py-2 text-xs text-muted">
                        {labels.cancelRestore}
                      </Link>
                    </div>
                  )}
                </GlassCard>
              ) : null}
              {backups.length === 0 ? (
                <p className="mt-3 text-xs text-muted">{labels.noBackups}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {backups.map((backup) => (
                    <li key={backup.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
                      <div>
                        <p className="text-xs font-medium text-ink" dir="ltr">{backup.id}</p>
                        {backup.valid ? (
                          <p className="mt-1 text-[0.6875rem] text-faint">
                            {backup.count} {labels.messageCount} · {new Date(backup.createdAt ?? '').toLocaleString('fa-IR')}
                          </p>
                        ) : (
                          <p className="mt-1 text-[0.6875rem] text-[#ffb3b3]">{labels.invalidBackup}</p>
                        )}
                      </div>
                      {backup.valid ? (
                        <form action={previewMessageRestoreAction}>
                          <input type="hidden" name="backupId" value={backup.id} />
                          <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-xs text-muted transition hover:text-ink">
                            {labels.restore}
                          </button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
          </section>
        ) : null}

        {canWriteContent ? (
          <section aria-labelledby="content-heading" className="mt-12">
            <h2 id="content-heading" className="text-lg font-semibold text-ink">
            {labels.content}
          </h2>
          <p className="mt-2 text-xs text-muted">{labels.contentHelp}</p>
          <p className="mt-1 text-[0.6875rem] text-faint">
            {labels.revision}: {meta.revision}
          </p>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {(
              [
                { kind: 'profile', value: snapshot.profile },
                { kind: 'site', value: snapshot.site },
              ] as const
            ).map((file) => (
              <GlassCard key={file.kind} className="p-5">
                <form action={saveContentAction} className="flex flex-col gap-3">
                  <input type="hidden" name="kind" value={file.kind} />
                  <input type="hidden" name="revision" value={meta.revision} />
                  <label
                    htmlFor={`json-${file.kind}`}
                    className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-faint"
                  >
                    data/{file.kind}.json
                  </label>
                  <textarea
                    id={`json-${file.kind}`}
                    name="json"
                    defaultValue={JSON.stringify(file.value, null, 2)}
                    rows={18}
                    dir="ltr"
                    spellCheck={false}
                    className="w-full rounded-2xl border border-line bg-white/[0.03] p-3 font-mono text-[0.6875rem] leading-relaxed text-ink outline-none focus:border-[var(--ring)]"
                  />
                  <button
                    type="submit"
                    className="self-start rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(236,244,255,0.8))] px-4 py-2 text-xs font-medium text-[#070810] transition active:scale-[0.973]"
                  >
                    {labels.save}
                  </button>
                </form>
              </GlassCard>
            ))}
          </div>
          </section>
        ) : null}

        {canManageUsers ? (
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="users-heading">
            <h2 id="users-heading" className="text-lg font-semibold text-ink">
              {labels.users}
            </h2>
            <p className="mt-2 text-xs text-muted">{labels.usersHelp}</p>
            <GlassCard className="mt-4 p-4">
              <form action={createManagedAccountAction} className="grid gap-3">
                <label className="grid gap-1 text-xs text-muted">
                  {labels.userName}
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="name"
                    className="rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-sm text-ink outline-none focus:border-[var(--ring)]"
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted">
                  {labels.userEmail}
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    dir="ltr"
                    className="rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-sm text-ink outline-none focus:border-[var(--ring)]"
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted">
                  {labels.userPassword}
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={200}
                    autoComplete="new-password"
                    dir="ltr"
                    className="rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-sm text-ink outline-none focus:border-[var(--ring)]"
                  />
                </label>
                <label className="grid gap-1 text-xs text-muted">
                  {labels.userRole}
                  <select name="role" defaultValue="member" className="rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-sm text-ink">
                    <option value="admin">admin</option>
                    <option value="editor">editor</option>
                    <option value="member">member</option>
                  </select>
                </label>
                <button type="submit" className="justify-self-start rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(236,244,255,0.8))] px-4 py-2 text-xs font-medium text-[#070810] transition active:scale-[0.973]">
                  {labels.addUser}
                </button>
              </form>
            </GlassCard>
            <ul className="mt-4 space-y-2">
              {accounts.map((account) => (
                <li key={account.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
                  <div>
                    <p className="text-sm text-ink">{account.name}</p>
                    <p className="text-[0.6875rem] text-faint" dir="ltr">
                      {account.email}
                    </p>
                  </div>
                  <form action={changeManagedAccountRoleAction} className="flex items-center gap-2">
                    <input type="hidden" name="userId" value={account.id} />
                    <select
                      name="role"
                      defaultValue={account.role}
                      aria-label={`${labels.userRole}: ${account.email}`}
                      className="rounded-full border border-line bg-white/[0.03] px-3 py-1.5 text-xs text-ink"
                    >
                      <option value="admin">admin</option>
                      <option value="editor">editor</option>
                      <option value="member">member</option>
                    </select>
                    <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-xs text-muted transition hover:text-ink">
                      {labels.changeRole}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="audit-heading">
            <h2 id="audit-heading" className="text-lg font-semibold text-ink">
              {labels.audit}
            </h2>
            <ul className="mt-4 space-y-2">
              {events.map((event) => (
                <li
                  key={`${event.at}-${event.action}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line px-4 py-2.5 text-[0.6875rem] text-muted"
                >
                  <span dir="ltr">
                    {event.action} · {event.actor}
                  </span>
                  <time dir="ltr" dateTime={event.at}>
                    {new Date(event.at).toLocaleString('fa-IR')}
                  </time>
                </li>
              ))}
            </ul>
          </section>
          </div>
        ) : null}

        <p className="mt-10 flex items-center gap-2 text-xs text-faint">
          <Icon name="layers" className="h-3.5 w-3.5" />
          Next.js · TypeScript · file-backed storage
        </p>
      </div>
    </main>
  );
}
