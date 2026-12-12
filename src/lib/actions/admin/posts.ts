'use server';
import { can, ipHash, requireUser } from '@/lib/auth';
import { audit } from '@/lib/repo/audit';
import { deletePosts, duplicatePost, getPost, getRevision, postTermIds, restorePosts, savePost, setStatus, slugTaken, trashPosts, uniqueSlug } from '@/lib/repo/posts';
import { ensureTags } from '@/lib/repo/terms';
import { sanitizeRich } from '@/lib/sanitize';
import type { Post, PostStatus, PostType, User } from '@/lib/types';
import { slugify, stripHtml } from '@/lib/utils';
import { bool, go, ids, list, locale, num, optId, refreshSite, str } from './_util';

function listPath(type: PostType) {
  return type === 'page' ? '/admin/pages' : '/admin/posts';
}

function mayEdit(user: User, post: Pick<Post, 'type' | 'author_id'>) {
  if (post.type === 'page') return can(user, 'pages');
  return can(user, 'posts:all') || (can(user, 'posts:own') && post.author_id === user.id);
}

export async function savePostAction(form: FormData) {
  const type: PostType = form.get('type') === 'page' ? 'page' : 'post';
  const user = await requireUser(type === 'page' ? 'pages' : 'posts:own');
  const id = optId(form, 'id');
  const existing = id ? getPost(id) : undefined;
  if (id && (!existing || !mayEdit(user, existing))) go(listPath(type), { error: 'forbidden' });

  const title = str(form, 'title', 300) || 'بدون عنوان';
  const loc = locale(form);
  const slug = slugify(str(form, 'slug', 120) || title) || `post-${Date.now()}`;
  if (slugTaken(type, loc, slug, id ?? undefined)) go(id ? `/admin/${type}s/${id}` : `/admin/${type}s/new`, { error: 'slug' });

  const content = sanitizeRich(String(form.get('content') ?? ''));
  const text = stripHtml(content);
  const intent = str(form, 'intent');
  let status: PostStatus = existing?.status === 'trash' ? 'draft' : (existing?.status ?? 'draft');
  if (intent === 'publish') status = 'published';
  else if (intent === 'draft') status = 'draft';
  else if (intent === 'pending') status = 'pending';
  else if (intent === 'update') status = (str(form, 'status') as PostStatus) || status;
  if (!['draft', 'pending', 'published'].includes(status)) status = 'draft';
  // Authors submit for review; editors/admins publish.
  if (status === 'published' && !can(user, 'posts:all') && existing?.status !== 'published') status = 'pending';

  let publishedAt = existing?.published_at ?? null;
  const when = str(form, 'published_at');
  if (when && !Number.isNaN(Date.parse(when))) publishedAt = new Date(when).toISOString();
  if (status === 'published' && !publishedAt) publishedAt = new Date().toISOString();

  const termIds = [...ids(form, 'categories'), ...(type === 'post' ? ensureTags(loc, list(form, 'tags')) : [])];
  const authorId = can(user, 'posts:all') ? optId(form, 'author_id') ?? existing?.author_id ?? user.id : existing?.author_id ?? user.id;

  const savedId = savePost(
    id,
    {
      type,
      locale: loc,
      slug,
      title,
      excerpt: str(form, 'excerpt', 600) || text.slice(0, 220),
      content,
      content_text: text,
      status,
      author_id: authorId,
      featured_media_id: optId(form, 'featured_media_id'),
      template: str(form, 'template') === 'full-width' ? 'full-width' : 'default',
      menu_order: num(form, 'menu_order'),
      comments_open: bool(form, 'comments_open'),
      pinned: bool(form, 'pinned'),
      meta_title: str(form, 'meta_title', 160),
      meta_description: str(form, 'meta_description', 320),
      published_at: publishedAt,
      termIds,
    },
    user.id,
  );
  audit(user.id, id ? `${type}.update` : `${type}.create`, `${type}:${savedId}`, { title, status }, await ipHash());
  refreshSite();
  const scheduled = status === 'published' && publishedAt && Date.parse(publishedAt) > Date.now();
  go(`/admin/${type}s/${savedId}`, {
    notice: scheduled ? 'scheduled' : status === 'published' ? (existing?.status === 'published' ? 'updated' : 'published') : id ? 'saved' : 'drafted',
  });
}

export async function bulkPostsAction(form: FormData) {
  const type: PostType = form.get('type') === 'page' ? 'page' : 'post';
  const user = await requireUser(type === 'page' ? 'pages' : 'posts:own');
  const action = str(form, 'bulk') || str(form, 'action');
  const targets = ids(form)
    .map((i) => getPost(i))
    .filter((p): p is Post => !!p && mayEdit(user, p))
    .map((p) => p.id);
  const back = str(form, 'back') || listPath(type);
  if (!targets.length) go(back);
  // Publishing is reserved for editors and admins, even when the request is crafted by hand.
  if (action === 'publish' && !can(user, 'posts:all')) go(back, { error: 'forbidden' });
  if (action === 'trash') trashPosts(targets);
  else if (action === 'restore') restorePosts(targets);
  else if (action === 'publish') setStatus(targets, 'published');
  else if (action === 'draft') setStatus(targets, 'draft');
  else if (action === 'delete') deletePosts(targets);
  else go(back);
  audit(user.id, `${type}.bulk_${action}`, targets.join(','));
  refreshSite();
  go(back, { notice: action === 'trash' ? 'trashed' : action === 'restore' ? 'restored' : action === 'delete' ? 'deleted' : 'bulk' });
}

export async function duplicatePostAction(form: FormData) {
  const user = await requireUser('posts:own');
  const p = getPost(num(form, 'id'));
  if (!p || !mayEdit(user, p)) go('/admin/posts', { error: 'forbidden' });
  const id = duplicatePost(p.id, user.id);
  audit(user.id, `${p.type}.duplicate`, `${p.type}:${id}`);
  go(`/admin/${p.type}s/${id}`, { notice: 'duplicated' });
}

export async function restoreRevisionAction(form: FormData) {
  const user = await requireUser('posts:own');
  const rev = getRevision(num(form, 'revision'));
  const p = rev ? getPost(rev.post_id) : undefined;
  if (!rev || !p || !mayEdit(user, p)) go('/admin/posts', { error: 'forbidden' });
  savePost(
    p.id,
    {
      ...p,
      title: rev.title,
      excerpt: rev.excerpt,
      content: rev.content,
      content_text: stripHtml(rev.content),
      comments_open: !!p.comments_open,
      pinned: !!p.pinned,
      termIds: postTermIds(p.id),
    },
    user.id,
  );
  audit(user.id, `${p.type}.revision_restore`, `${p.type}:${p.id}`, { revision: rev.id });
  refreshSite();
  go(`/admin/${p.type}s/${p.id}`, { notice: 'restored' });
}

export async function quickDraftAction(form: FormData) {
  const user = await requireUser('posts:own');
  const title = str(form, 'title', 300);
  const body = str(form, 'content', 5000);
  if (!title) go('/admin', { error: 'invalid' });
  const html = body
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!).replace(/\n/g, '<br>')}</p>`)
    .join('');
  const loc = locale(form);
  const id = savePost(
    null,
    {
      type: 'post', locale: loc, slug: uniqueSlug('post', loc, slugify(title) || `draft-${Date.now()}`), title, excerpt: body.slice(0, 220), content: html, content_text: body,
      status: 'draft', author_id: user.id, featured_media_id: null, template: 'default', menu_order: 0, comments_open: true, pinned: false,
      meta_title: '', meta_description: '', published_at: null, termIds: [],
    },
    user.id,
  );
  audit(user.id, 'post.create', `post:${id}`, { title, quick: true });
  go('/admin', { notice: 'drafted' });
}

/** Bound variants for buttons using formAction (React drops a button's name/value when formAction is a function). */
export async function trashPostAction(form: FormData) {
  form.set('bulk', 'trash');
  return bulkPostsAction(form);
}
export async function restorePostAction(id: number, form: FormData) {
  form.delete('ids');
  form.append('ids', String(id));
  form.set('bulk', 'restore');
  return bulkPostsAction(form);
}
export async function duplicateByIdAction(id: number) {
  const fd = new FormData();
  fd.set('id', String(id));
  return duplicatePostAction(fd);
}
