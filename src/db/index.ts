import 'server-only';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { migrations } from './schema';
import { seed } from './seed';

export type DB = Database.Database;

export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const BACKUP_DIR = path.join(DATA_DIR, 'backups');
export const DB_FILE = path.join(DATA_DIR, 'site.db');

const globalForDb = globalThis as unknown as { __db?: DB };

function open(): DB {
  for (const dir of [DATA_DIR, UPLOAD_DIR, BACKUP_DIR]) fs.mkdirSync(dir, { recursive: true });
  const db = new Database(DB_FILE);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');
  migrate(db);
  return db;
}

function migrate(db: DB) {
  const current = db.pragma('user_version', { simple: true }) as number;
  if (current >= migrations.length) return;
  const run = db.transaction(() => {
    for (let i = current; i < migrations.length; i++) {
      db.exec(migrations[i]!);
    }
    db.pragma(`user_version = ${migrations.length}`);
    if (current === 0) seed(db);
  });
  run();
}

export function db(): DB {
  if (!globalForDb.__db) globalForDb.__db = open();
  return globalForDb.__db;
}

export function now(): string {
  return new Date().toISOString();
}

/** Parse a JSON column, never throwing. */
export function json<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
