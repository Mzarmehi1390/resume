import 'server-only';
import { hashPassword } from './auth';
import { adoptOrphans, countUsers, createUser } from './repo/users';

/** If ADMIN_EMAIL / ADMIN_PASSWORD are set and no user exists, create the first admin. */
export function ensureEnvAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 8) return;
  if (countUsers() > 0) return;
  adoptOrphans(createUser({ email, name: 'Admin', role: 'admin', passwordHash: hashPassword(password) }));
}
