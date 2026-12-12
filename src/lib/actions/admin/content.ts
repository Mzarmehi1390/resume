'use server';
import { can, ipHash, requireUser } from '@/lib/auth';
import type { User } from '@/lib/types';
import { audit } from '@/lib/repo/audit';
import { deleteTerm, saveTerm } from '@/lib/repo/terms';
import { deleteMedia, getMedia, updateMedia } from '@/lib/repo/media';

/** Authors manage only their own uploads; editors and admins manage all. */
const mayManageMedia = (user: User, id: number) => {
  const m = getMedia(id);
  return !!m && (can(user, 'posts:all') || m.uploaded_by === user.id);
};
import { deleteComments, getComment, setCommentStatus, addComment, updateCommentContent } from '@/lib/repo/comments';
import { deleteMessages, setMessageStatus, toggleStar } from '@/lib/repo/messages';
import { sanitizePlain } from '@/lib/sanitize';
import type { CommentStatus, MessageStatus } from '@/lib/types';
import { go, ids, locale, num, refreshSite, str } from './_util';

/* ---------------------------------------------------------------- terms */
export async function saveTermAction(form: FormData) {
  const user = await requireUser('posts:all');
  const taxonomy = form.get('taxonomy') === 'tag' ? 'tag' : 'category';
  const name = str(form, 'name', 80);
  if (!name) go(`/admin/terms?tax=${taxonomy}`, { error: 'invalid' });
  const id = num(form, 'id') || null;
  try {
    saveTerm(id, { taxonomy, locale: locale(form), name, slug: str(form, 'slug', 80), description: str(form, 'description', 400) });
  } catch {
    go(`/admin/terms?tax=${taxonomy}`, { error: 'slug' });
  }
  audit(user.id, `term.${id ? 'update' : 'create'}`, `${taxonomy}:${name}`);
  refreshSite();
  go(`/admin/terms?tax=${taxonomy}`, { notice: id ? 'saved' : 'created' });
}

export async function deleteTermAction(form: FormData) {
  const user = await requireUser('posts:all');
  const taxonomy = form.get('taxonomy') === 'tag' ? 'tag' : 'category';
  deleteTerm(num(form, 'id'));
  audit(user.id, 'term.delete', `${taxonomy}:${num(form, 'id')}`);
  refreshSite();
  go(`/admin/terms?tax=${taxonomy}`, { notice: 'deleted' });
}

/* ---------------------------------------------------------------- media */
export async function updateMediaAction(form: FormData) {
  const user = await requireUser('media');
  const id = num(form, 'id');
  if (!mayManageMedia(user, id)) go('/admin/media', { error: 'forbidden' });
  updateMedia(id, str(form, 'alt', 300), str(form, 'title', 200));
  audit(user.id, 'media.update', `media:${id}`);
  go('/admin/media', { item: id, notice: 'saved' });
}

export async function deleteMediaAction(form: FormData) {
  const user = await requireUser('media');
  const targets = (ids(form).length ? ids(form) : [num(form, 'id')]).filter((id) => mayManageMedia(user, id));
  if (!targets.length) go('/admin/media', { error: 'forbidden' });
  for (const id of targets) await deleteMedia(id);
  audit(user.id, 'media.delete', targets.join(','), '', await ipHash());
  refreshSite();
  go('/admin/media', { notice: 'deleted' });
}

/* ------------------------------------------------------------- comments */
export async function bulkCommentsAction(form: FormData) {
  const user = await requireUser('comments');
  const action = str(form, 'bulk');
  const targets = ids(form);
  const back = str(form, 'back') || '/admin/comments';
  if (!targets.length) go(back);
  const map: Record<string, CommentStatus> = { approve: 'approved', unapprove: 'pending', spam: 'spam', trash: 'trash', restore: 'pending' };
  if (action === 'delete') deleteComments(targets);
  else if (map[action]) setCommentStatus(targets, map[action]!);
  audit(user.id, `comment.${action}`, targets.join(','));
  refreshSite();
  go(back, { notice: action === 'approve' ? 'approved' : action === 'delete' ? 'deleted' : 'bulk' });
}

export async function replyCommentAction(form: FormData) {
  const user = await requireUser('comments');
  const parent = getComment(num(form, 'parent'));
  const content = sanitizePlain(str(form, 'content', 3000));
  if (!parent || content.length < 2) go('/admin/comments', { error: 'invalid' });
  if (parent.status === 'pending') setCommentStatus([parent.id], 'approved');
  addComment({
    post_id: parent.post_id,
    parent_id: parent.parent_id ?? parent.id,
    user_id: user.id,
    author_name: user.name,
    author_email: user.email,
    content,
    status: 'approved',
    ip_hash: await ipHash(),
  });
  audit(user.id, 'comment.reply', `comment:${parent.id}`);
  refreshSite();
  go(str(form, 'back') || '/admin/comments', { notice: 'saved' });
}

export async function editCommentAction(form: FormData) {
  const user = await requireUser('comments');
  const id = num(form, 'id');
  updateCommentContent(id, sanitizePlain(str(form, 'content', 3000)));
  audit(user.id, 'comment.edit', `comment:${id}`);
  refreshSite();
  go(str(form, 'back') || '/admin/comments', { notice: 'saved' });
}

/* ------------------------------------------------------------- messages */
export async function messageAction(form: FormData) {
  const user = await requireUser('messages');
  const action = str(form, 'bulk');
  const targets = ids(form);
  const back = str(form, 'back') || '/admin/messages';
  if (!targets.length) go(back);
  const map: Record<string, MessageStatus> = { read: 'read', unread: 'new', archive: 'archived', restore: 'read' };
  if (action === 'delete') deleteMessages(targets);
  else if (action === 'star') targets.forEach((t) => toggleStar(t));
  else if (map[action]) setMessageStatus(targets, map[action]!);
  audit(user.id, `message.${action}`, targets.join(','));
  go(action === 'delete' || action === 'archive' ? '/admin/messages' : back, { notice: action === 'delete' ? 'deleted' : 'updated' });
}
