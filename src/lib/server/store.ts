import { createHash, randomUUID } from 'node:crypto';
import { appendFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { ContactMessage, MessageState, Role } from '@/types/content';

/**
 * File-backed persistence, the same decision the original platform made: no
 * runtime dependencies, atomic writes, and `/app/data` mounted as a volume.
 *
 * Every mutation runs through `withLock`, so concurrent requests inside the one
 * server process cannot interleave a read-modify-write.
 */

export const dataDir = process.env.DATA_DIR ?? path.join(process.cwd(), 'data');
const runtimeDir = path.join(dataDir, 'runtime');

export async function ensureRuntime(): Promise<void> {
  await mkdir(runtimeDir, { recursive: true });
}

async function readText(file: string): Promise<string | null> {
  try {
    return await readFile(path.join(runtimeDir, file), 'utf8');
  } catch {
    return null;
  }
}

export async function readJson<T>(file: string, fallback: T): Promise<T> {
  const text = await readText(file);
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

/** Write to a temporary file, then rename: a reader never sees a torn file. */
export async function writeJson<T>(file: string, value: T): Promise<void> {
  await ensureRuntime();
  const target = path.join(runtimeDir, file);
  const temporary = `${target}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(temporary, target);
}

export async function appendLine<T>(file: string, value: T): Promise<void> {
  await ensureRuntime();
  await appendFile(path.join(runtimeDir, file), `${JSON.stringify(value)}\n`, 'utf8');
}

export async function readLines<T>(file: string): Promise<T[]> {
  const text = await readText(file);
  if (!text) return [];

  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed as T[];
  } catch {
    // NDJSON is the normal format; keep reading line by line below.
  }

  return text
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as T];
      } catch {
        return [];
      }
    });
}

const locks = new Map<string, Promise<unknown>>();

/** Serialise read-modify-write per key, in the one process that owns the files. */
export function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(key) ?? Promise.resolve();
  const next = previous.then(task, task);
  locks.set(
    key,
    next.catch(() => undefined),
  );
  return next;
}

/* -------------------------------------------------------------------------- */
/* Users                                                                      */
/* -------------------------------------------------------------------------- */

export interface StoredUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: Role;
  readonly passwordHash: string;
  readonly createdAt: string;
}

export async function readUsers(): Promise<StoredUser[]> {
  return readJson<StoredUser[]>('users.json', []);
}

export async function writeUsers(users: readonly StoredUser[]): Promise<void> {
  await writeJson('users.json', users);
}

/* -------------------------------------------------------------------------- */
/* Sessions                                                                   */
/* -------------------------------------------------------------------------- */

export interface StoredSession {
  readonly id: string;
  readonly tokenHash: string;
  readonly userId: string;
  readonly role: Role;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export async function readSessions(): Promise<StoredSession[]> {
  return readJson<StoredSession[]>('sessions.json', []);
}

export async function writeSessions(sessions: readonly StoredSession[]): Promise<void> {
  await writeJson('sessions.json', sessions);
}

/* -------------------------------------------------------------------------- */
/* Messages                                                                   */
/* -------------------------------------------------------------------------- */

const messagesFile = 'messages.ndjson';
const messageBackupDir = path.join(runtimeDir, 'message-backups');
const messageBackupPattern = /^messages-backup-[a-f0-9-]+\.json$/;
const MESSAGE_BACKUP_SCHEMA = 1;

interface MessageBackup {
  readonly schemaVersion: number;
  readonly createdAt: string;
  readonly count: number;
  readonly messages: readonly ContactMessage[];
  readonly checksum: string;
}

function checksum(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value) ?? '').digest('hex');
}

function normalizeBackupMessages(value: unknown): ContactMessage[] | null {
  if (!Array.isArray(value) || value.length > 50_000) return null;
  const ids = new Set<string>();
  const messages: ContactMessage[] = [];

  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const message = item as Record<string, unknown>;
    const id = message.id;
    const name = message.name;
    const email = message.email;
    const subject = message.subject ?? '';
    const body = message.message;
    const createdAt = message.createdAt;
    const status = message.status ?? 'new';
    const locale = message.locale ?? 'fa';
    const ipHash = message.ipHash ?? '';

    if (
      typeof id !== 'string' || !id || id.length > 100 || ids.has(id) ||
      typeof name !== 'string' || !name.trim() || name.length > 120 ||
      typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof subject !== 'string' || subject.length > 120 ||
      typeof body !== 'string' || !body.trim() || body.length > 4_000 ||
      typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt)) ||
      !['new', 'unread', 'read', 'archived'].includes(String(status)) ||
      (locale !== 'fa' && locale !== 'en') || typeof ipHash !== 'string'
    ) return null;

    ids.add(id);
    messages.push({
      id,
      name,
      email,
      subject,
      message: body,
      status: status === 'unread' ? 'new' : status as MessageState,
      createdAt,
      locale,
      ipHash,
    });
  }

  return messages;
}

async function writeMessagesAtomically(messages: readonly ContactMessage[]): Promise<void> {
  await ensureRuntime();
  const target = path.join(runtimeDir, messagesFile);
  const temporary = `${target}.${randomUUID()}.tmp`;
  const body = messages.map((message) => JSON.stringify(message)).join('\n');
  try {
    await writeFile(temporary, body ? `${body}\n` : '', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
}

export async function readMessages(): Promise<ContactMessage[]> {
  const messages = await readLines<ContactMessage>(messagesFile);
  return [...messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function appendMessage(message: ContactMessage): Promise<void> {
  await withLock('messages', () => appendLine(messagesFile, message));
}

export async function setMessageStatus(id: string, status: MessageState): Promise<boolean> {
  return withLock('messages', async () => {
    const messages = await readLines<ContactMessage>(messagesFile);
    const index = messages.findIndex((message) => message.id === id);
    if (index === -1) return false;
    messages[index] = { ...messages[index]!, status };
    await writeMessagesAtomically(messages);
    return true;
  });
}

export async function deleteMessage(id: string): Promise<boolean> {
  return withLock('messages', async () => {
    const messages = await readLines<ContactMessage>(messagesFile);
    const next = messages.filter((message) => message.id !== id);
    if (next.length === messages.length) return false;
    await writeMessagesAtomically(next);
    return true;
  });
}

async function readMessageBackup(id: string): Promise<MessageBackup> {
  if (typeof id !== 'string' || path.basename(id) !== id || !messageBackupPattern.test(id)) {
    throw Object.assign(new Error('Backup not found'), { code: 'BACKUP_NOT_FOUND' });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path.join(messageBackupDir, id), 'utf8')) as unknown;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw Object.assign(new Error('Backup not found'), { code: 'BACKUP_NOT_FOUND' });
    }
    if (error instanceof SyntaxError) {
      throw Object.assign(new Error('Backup is invalid JSON'), { code: 'BACKUP_INVALID' });
    }
    throw error;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('Backup is corrupt or incompatible'), { code: 'BACKUP_INVALID' });
  }

  const envelope = parsed as Record<string, unknown>;
  const messages = normalizeBackupMessages(envelope.messages);
  const { checksum: suppliedChecksum, ...payload } = envelope;
  if (
    envelope.schemaVersion !== MESSAGE_BACKUP_SCHEMA ||
    typeof envelope.createdAt !== 'string' || !Number.isFinite(Date.parse(envelope.createdAt)) ||
    !Number.isSafeInteger(envelope.count) || envelope.count !== messages?.length || !messages ||
    typeof suppliedChecksum !== 'string' || !/^[a-f0-9]{64}$/.test(suppliedChecksum) ||
    checksum(payload) !== suppliedChecksum
  ) {
    throw Object.assign(new Error('Backup is corrupt or incompatible'), { code: 'BACKUP_INVALID' });
  }

  return {
    schemaVersion: MESSAGE_BACKUP_SCHEMA,
    createdAt: envelope.createdAt,
    count: envelope.count as number,
    messages,
    checksum: suppliedChecksum,
  };
}

export async function createMessageBackup(): Promise<{ id: string; createdAt: string; count: number; checksum: string }> {
  return withLock('messages', async () => {
    const messages = normalizeBackupMessages(await readLines<ContactMessage>(messagesFile));
    if (!messages) throw Object.assign(new Error('Current message data is invalid'), { code: 'MESSAGE_DATA_INVALID' });
    const payload = {
      schemaVersion: MESSAGE_BACKUP_SCHEMA,
      createdAt: new Date().toISOString(),
      count: messages.length,
      messages,
    };
    const backup = { ...payload, checksum: checksum(payload) };
    await mkdir(messageBackupDir, { recursive: true });
    const id = `messages-backup-${Date.now()}-${randomUUID()}.json`;
    const target = path.join(messageBackupDir, id);
    const temporary = `${target}.tmp`;
    try {
      await writeFile(temporary, `${JSON.stringify(backup, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
      await rename(temporary, target);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
    return { id, createdAt: payload.createdAt, count: payload.count, checksum: backup.checksum };
  });
}

export async function listMessageBackups(): Promise<Array<{ id: string; createdAt?: string; count?: number; valid: boolean }>> {
  let names: string[];
  try {
    names = await readdir(messageBackupDir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }

  const items = await Promise.all(names.filter((name) => messageBackupPattern.test(name)).map(async (id) => {
    try {
      const backup = await readMessageBackup(id);
      return { id, createdAt: backup.createdAt, count: backup.count, valid: true };
    } catch {
      return { id, valid: false };
    }
  }));
  return items.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
}

export async function previewMessageRestore(id: string): Promise<{
  readonly id: string;
  readonly createdAt: string;
  readonly backupCount: number;
  readonly currentCount: number;
  readonly currentChecksum: string;
  readonly changes: boolean;
}> {
  return withLock('messages', async () => {
    const backup = await readMessageBackup(id);
    const current = normalizeBackupMessages(await readLines<ContactMessage>(messagesFile));
    if (!current) throw Object.assign(new Error('Current message data is invalid'), { code: 'MESSAGE_DATA_INVALID' });
    const currentChecksum = checksum(current);
    return {
      id,
      createdAt: backup.createdAt,
      backupCount: backup.count,
      currentCount: current.length,
      currentChecksum,
      changes: currentChecksum !== checksum(backup.messages),
    };
  });
}

export async function restoreMessageBackup(id: string, expectedChecksum: string): Promise<number> {
  return withLock('messages', async () => {
    const backup = await readMessageBackup(id);
    const current = normalizeBackupMessages(await readLines<ContactMessage>(messagesFile));
    if (!current) throw Object.assign(new Error('Current message data is invalid'), { code: 'MESSAGE_DATA_INVALID' });
    const currentChecksum = checksum(current);
    if (currentChecksum !== expectedChecksum) {
      throw Object.assign(new Error('Message snapshot conflict'), { code: 'MESSAGE_CONFLICT', currentChecksum });
    }
    await writeMessagesAtomically(backup.messages);
    return backup.count;
  });
}

export interface MessageStats {
  readonly total: number;
  readonly unread: number;
  readonly archived: number;
}

export function messageStats(messages: readonly ContactMessage[]): MessageStats {
  return {
    total: messages.length,
    unread: messages.filter((message) => message.status === 'new').length,
    archived: messages.filter((message) => message.status === 'archived').length,
  };
}
