'use server';
import { destroyUserSessions, hashPassword, ipHash, requireUser, verifyPassword, currentToken } from '@/lib/auth';
import { audit } from '@/lib/repo/audit';
import { countAdmins, createUser, deleteUser, getHash, getUser, setPassword, updateUser } from '@/lib/repo/users';
import type { Role } from '@/lib/types';
import { go, num, optId, str } from './_util';

const roleOf = (v: string): Role => (v === 'admin' || v === 'editor' ? v : 'author');
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export async function createUserAction(form: FormData) {
  const me = await requireUser('users');
  const email = str(form, 'email', 160).toLowerCase();
  const name = str(form, 'name', 80);
  const password = String(form.get('password') ?? '');
  if (!emailOk(email) || name.length < 2 || password.length < 8) go('/admin/users/new', { error: 'invalid' });
  let id: number;
  try {
    id = createUser({ email, name, role: roleOf(str(form, 'role')), passwordHash: hashPassword(password), bio: str(form, 'bio', 600) });
  } catch {
    go('/admin/users/new', { error: 'email' });
  }
  audit(me.id, 'user.create', `user:${id}`, { email }, await ipHash());
  go('/admin/users', { notice: 'created' });
}

export async function updateUserAction(form: FormData) {
  const me = await requireUser('users');
  const id = num(form, 'id');
  const u = getUser(id);
  if (!u) go('/admin/users', { error: 'notfound' });
  const email = str(form, 'email', 160).toLowerCase();
  if (!emailOk(email)) go(`/admin/users/${id}`, { error: 'invalid' });
  let role = roleOf(str(form, 'role'));
  if (u.role === 'admin' && role !== 'admin' && (countAdmins() <= 1 || u.id === me.id)) role = 'admin';
  try {
    updateUser(id, { name: str(form, 'name', 80) || u.name, email, role, bio: str(form, 'bio', 600), avatar_id: optId(form, 'avatar_id') });
  } catch {
    go(`/admin/users/${id}`, { error: 'email' });
  }
  const password = String(form.get('password') ?? '');
  if (password) {
    if (password.length < 8) go(`/admin/users/${id}`, { error: 'password' });
    setPassword(id, hashPassword(password));
    destroyUserSessions(id);
  }
  audit(me.id, 'user.update', `user:${id}`, { role });
  if (role !== roleOf(str(form, 'role'))) go(`/admin/users/${id}`, { error: 'lastadmin' });
  go(`/admin/users/${id}`, { notice: 'saved' });
}

export async function deleteUserAction(form: FormData) {
  const me = await requireUser('users');
  const u = getUser(num(form, 'id'));
  if (!u) go('/admin/users');
  if (u.id === me.id) go('/admin/users', { error: 'self' });
  if (u.role === 'admin' && countAdmins() <= 1) go('/admin/users', { error: 'lastadmin' });
  deleteUser(u.id, me.id);
  audit(me.id, 'user.delete', `user:${u.id}`, { email: u.email });
  go('/admin/users', { notice: 'deleted' });
}

/* ---------------------------------------------------------------- my account */
export async function updateAccountAction(form: FormData) {
  const me = await requireUser();
  const email = str(form, 'email', 160).toLowerCase();
  if (!emailOk(email)) go('/admin/account', { error: 'invalid' });
  try {
    updateUser(me.id, { name: str(form, 'name', 80) || me.name, email, bio: str(form, 'bio', 600), avatar_id: optId(form, 'avatar_id') });
  } catch {
    go('/admin/account', { error: 'email' });
  }
  audit(me.id, 'account.update', `user:${me.id}`);
  go('/admin/account', { notice: 'saved' });
}

export async function changePasswordAction(form: FormData) {
  const me = await requireUser();
  const current = String(form.get('current') ?? '');
  const next = String(form.get('password') ?? '');
  const confirm = String(form.get('confirm') ?? '');
  if (!verifyPassword(current, getHash(me.id) ?? '')) go('/admin/account', { error: 'current' });
  if (next.length < 8 || next !== confirm) go('/admin/account', { error: 'password' });
  setPassword(me.id, hashPassword(next));
  destroyUserSessions(me.id, await currentToken());
  audit(me.id, 'account.password', `user:${me.id}`, '', await ipHash());
  go('/admin/account', { notice: 'password' });
}

export async function signOutOthersAction() {
  const me = await requireUser();
  destroyUserSessions(me.id, await currentToken());
  audit(me.id, 'account.sessions_revoked', `user:${me.id}`);
  go('/admin/account', { notice: 'sessions' });
}
