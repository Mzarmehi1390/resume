'use server';

import { writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { audit } from '@/lib/server/audit';
import {
  changeManagedAccountRole,
  createManagedAccount,
  requireCapability,
} from '@/lib/server/auth';
import {
  createMessageBackup,
  deleteMessage,
  previewMessageRestore,
  readJson,
  restoreMessageBackup,
  setMessageStatus,
  withLock,
  writeJson,
} from '@/lib/server/store';
import type { MessageState, Role } from '@/types/content';

/**
 * Every admin mutation.
 *
 * Each action re-checks the capability it needs on the server — the panel never
 * decides authorisation — then revalidates the pages it changed and redirects
 * back with a short status the panel turns into a sentence.
 */

const contentDir = process.env.DATA_DIR ?? path.join(process.cwd(), 'data');
const validStatuses: readonly MessageState[] = ['new', 'read', 'archived'];

export interface ContentMeta {
  readonly revision: number;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

export async function updateMessageStatusAction(formData: FormData): Promise<void> {
  const user = await requireCapability('messages:write');
  if (!user) redirect('/login');

  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '') as MessageState;
  if (!id || !validStatuses.includes(status)) redirect('/admin?status=invalid');

  await setMessageStatus(id, status);
  await audit('message.status', user.email, `${id}:${status}`);
  revalidatePath('/admin');
  redirect('/admin?status=updated');
}

export async function deleteMessageAction(formData: FormData): Promise<void> {
  const user = await requireCapability('messages:write');
  if (!user) redirect('/login');

  const id = String(formData.get('id') ?? '');
  if (!id) redirect('/admin?status=invalid');

  await deleteMessage(id);
  await audit('message.delete', user.email, id);
  revalidatePath('/admin');
  redirect('/admin?status=deleted');
}

export async function createMessageBackupAction(): Promise<void> {
  const user = await requireCapability('messages:write');
  if (!user) redirect('/login');

  let status = 'backup-failed';
  try {
    const backup = await createMessageBackup();
    await audit('messages.backup.created', user.email, `${backup.id}:${backup.count}`);
    status = 'backup-created';
  } catch {
    // Keep filesystem details out of the redirect and the rendered page.
  }
  revalidatePath('/admin');
  redirect(`/admin?status=${status}`);
}

export async function previewMessageRestoreAction(formData: FormData): Promise<void> {
  const user = await requireCapability('messages:write');
  if (!user) redirect('/login');

  const id = String(formData.get('backupId') ?? '');
  let previewChecksum = '';
  try {
    previewChecksum = (await previewMessageRestore(id)).currentChecksum;
  } catch {
    redirect('/admin?status=restore-invalid');
  }
  redirect(`/admin?restore=${encodeURIComponent(id)}&checksum=${encodeURIComponent(previewChecksum)}`);
}

export async function restoreMessageBackupAction(formData: FormData): Promise<void> {
  const user = await requireCapability('messages:write');
  if (!user) redirect('/login');

  const id = String(formData.get('backupId') ?? '');
  const expectedChecksum = String(formData.get('checksum') ?? '');
  let status = 'restore-invalid';
  try {
    const count = await restoreMessageBackup(id, expectedChecksum);
    await audit('messages.backup.restored', user.email, `${id}:${count}`);
    status = 'restore-completed';
  } catch (error) {
    status = (error as { code?: string }).code === 'MESSAGE_CONFLICT' ? 'restore-conflict' : 'restore-invalid';
  }
  revalidatePath('/admin');
  redirect(`/admin?status=${status}`);
}

const validRoles: readonly Role[] = ['admin', 'editor', 'member'];

export async function createManagedAccountAction(formData: FormData): Promise<void> {
  const actor = await requireCapability('users:manage');
  if (!actor) redirect('/login');

  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const role = String(formData.get('role') ?? '') as Role;
  if (
    name.length < 2 || name.length > 80 || email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 12 || password.length > 200 || !validRoles.includes(role)
  ) redirect('/admin?status=user-invalid');

  const result = await createManagedAccount({ email, name, password, role });
  if (result === 'exists') redirect('/admin?status=user-exists');
  await audit('user.created', actor.email, `${email}:${role}`);
  revalidatePath('/admin');
  redirect('/admin?status=user-created');
}

export async function changeManagedAccountRoleAction(formData: FormData): Promise<void> {
  const actor = await requireCapability('users:manage');
  if (!actor) redirect('/login');

  const userId = String(formData.get('userId') ?? '');
  const role = String(formData.get('role') ?? '') as Role;
  if (!userId || !validRoles.includes(role)) redirect('/admin?status=user-invalid');

  const result = await changeManagedAccountRole(userId, role, actor.id);
  if (result === 'last-admin') redirect('/admin?status=last-admin');
  if (result === 'self') redirect('/admin?status=self-role');
  if (result === 'missing') redirect('/admin?status=user-missing');

  await audit('user.role.changed', actor.email, `${userId}:${role}`);
  revalidatePath('/admin');
  redirect('/admin?status=role-updated');
}

async function readMeta(): Promise<ContentMeta> {
  return readJson<ContentMeta>('content-meta.json', {
    revision: 1,
    updatedAt: new Date(0).toISOString(),
    updatedBy: 'seed',
  });
}

export async function currentRevision(): Promise<ContentMeta> {
  return readMeta();
}

/**
 * Save one content file.
 *
 * The form carries the revision it read; a stale revision is rejected instead of
 * silently overwriting a change made in another tab — the same optimistic
 * concurrency rule the original platform used.
 */
export async function saveContentAction(formData: FormData): Promise<void> {
  const user = await requireCapability('content:write');
  if (!user) redirect('/login');

  const kind = String(formData.get('kind') ?? '');
  const raw = String(formData.get('json') ?? '');
  const revision = Number(formData.get('revision') ?? 0);

  if (kind !== 'profile' && kind !== 'site') redirect('/admin?status=invalid');

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    redirect('/admin?status=invalid-json');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    redirect('/admin?status=invalid-json');
  }

  const saved = await withLock('content', async () => {
    const meta = await readMeta();
    if (revision !== meta.revision) return false;

    const target = path.join(contentDir, `${kind}.json`);
    const temporary = `${target}.${randomUUID()}.tmp`;
    await writeFile(temporary, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
    await rename(temporary, target);

    await writeJson<ContentMeta>('content-meta.json', {
      revision: meta.revision + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: user.email,
    });

    return true;
  });

  if (!saved) redirect('/admin?status=conflict');

  await audit('content.saved', user.email, kind);
  revalidatePath('/', 'layout');
  revalidatePath('/admin');
  redirect('/admin?status=saved');
}
