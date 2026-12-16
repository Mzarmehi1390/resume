import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Copy, Eye, FilePlus2, FileText, MessageSquare, Pencil, Pin, Search, Trash2, Undo2 } from 'lucide-react';
import { can, requireUser } from '@/lib/auth';
import { bulkPostsAction, duplicateByIdAction, duplicatePostAction, restorePostAction, savePostAction, trashPostAction } from '@/lib/actions/admin/posts';
import { href } from '@/lib/i18n';
import { getMedia } from '@/lib/repo/media';
import { adminListPosts, getPost, listRevisions, postTerms, statusCounts } from '@/lib/repo/posts';
import { listTerms } from '@/lib/repo/terms';
import { listUsers } from '@/lib/repo/users';
import type { Locale, PostStatus, PostType } from '@/lib/types';
import { formatDate, mediaUrl, timeAgo, toDigits } from '@/lib/utils';
import { AutoSubmitSelect, SelectAll, SubmitButton } from './client';
import { PostEditor } from './post-editor';
import { AdminPagination, Empty, LocaleBadge, Notice, PageHeader, Status, Tabs } from './ui';

export type SP = Promise<Record<string, string | undefined>>;

export async function PostListScreen({ type, searchParams }: { type: PostType; searchParams: SP }) {
  const user = await requireUser(type === 'page' ? 'pages' : 'posts:own');
  const sp = await searchParams;
  const base = type === 'page' ? '/admin/pages' : '/admin/posts';
  const status = (sp.status ?? 'all') as PostStatus | 'all' | 'scheduled';
  const locale = (sp.locale === 'fa' || sp.locale === 'en' ? sp.locale : 'all') as Locale | 'all';
  const catId = Number(sp.cat);
  const termId = Number.isInteger(catId) && catId > 0 ? catId : undefined;
  const onlyMine = type === 'post' && !can(user, 'posts:all');
  const res = adminListPosts({ type, status, locale, q: sp.q, termId, authorId: onlyMine ? user.id : undefined, page: Number(sp.page) || 1, sort: sp.sort as 'date' });
  const counts = statusCounts(type, locale);
  const cats = type === 'post' ? listTerms('category', 'all') : [];
  const label = type === 'page' ? 'برگه' : 'نوشته';
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { status: sp.status, locale: sp.locale, q: sp.q, cat: sp.cat, sort: sp.sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== '' && v !== 'all') p.set(k, String(v));
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };
  const back = qs({ page: res.page > 1 ? res.page : undefined });
  const inTrash = status === 'trash';

  return (
    <>
      <PageHeader
        title={type === 'page' ? 'برگه‌ها' : 'نوشته‌ها'}
        description={type === 'page' ? 'برگه‌های ثابت سایت مانند «درباره» و «حریم خصوصی».' : 'مقاله‌های وبلاگ به دو زبان.'}
        icon={<FileText size={20} />}
        actions={
          <Link href={`${base}/new`} className="neu-btn-primary">
            <FilePlus2 size={17} /> {label} تازه
          </Link>
        }
      />
      <Notice notice={sp.notice} error={sp.error} />
      <Tabs
        active={status}
        items={[
          { key: 'all', label: 'همه', count: counts.all, href: qs({ status: undefined, page: undefined }) },
          { key: 'published', label: 'منتشرشده', count: counts.published, href: qs({ status: 'published', page: undefined }) },
          ...(counts.scheduled ? [{ key: 'scheduled', label: 'زمان‌بندی', count: counts.scheduled, href: qs({ status: 'scheduled', page: undefined }) }] : []),
          { key: 'draft', label: 'پیش‌نویس', count: counts.draft, href: qs({ status: 'draft', page: undefined }) },
          ...(counts.pending ? [{ key: 'pending', label: 'در انتظار', count: counts.pending, href: qs({ status: 'pending', page: undefined }) }] : []),
          { key: 'trash', label: 'زباله‌دان', count: counts.trash, href: qs({ status: 'trash', page: undefined }) },
        ]}
      />

      <form className="mb-5 flex flex-wrap items-center gap-3" action={base}>
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={sp.q} placeholder={`جستجوی ${label}‌ها…`} className="neu-input !ps-10" />
        </div>
        <AutoSubmitSelect name="locale" defaultValue={locale} className="neu-input !w-auto" aria-label="زبان">
          <option value="all">همه زبان‌ها</option>
          <option value="fa">فارسی</option>
          <option value="en">English</option>
        </AutoSubmitSelect>
        {type === 'post' && (
          <AutoSubmitSelect name="cat" defaultValue={sp.cat ?? ''} className="neu-input !w-auto" aria-label="دسته">
            <option value="">همه دسته‌ها</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.locale === 'fa' ? 'فا' : 'EN'})</option>
            ))}
          </AutoSubmitSelect>
        )}
        <AutoSubmitSelect name="sort" defaultValue={sp.sort ?? ''} className="neu-input !w-auto" aria-label="مرتب‌سازی">
          <option value="">{type === 'page' ? 'ترتیب' : 'تاریخ انتشار'}</option>
          <option value="updated">آخرین ویرایش</option>
          <option value="title">عنوان</option>
          <option value="views">بازدید</option>
        </AutoSubmitSelect>
        <button className="neu-btn">فیلتر</button>
      </form>

      {res.rows.length === 0 ? (
        <Empty title={`${label}ای پیدا نشد`}>
          {sp.q ? 'عبارت دیگری را امتحان کنید.' : <Link href={`${base}/new`} className="font-bold text-accent-ink">اولین {label} را بنویسید</Link>}
        </Empty>
      ) : (
        <form action={bulkPostsAction}>
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="back" value={back} />
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select name="bulk" className="neu-input !w-auto" aria-label="کار گروهی" defaultValue="">
              <option value="" disabled>کارهای گروهی</option>
              {inTrash ? (
                <>
                  <option value="restore">بازیابی</option>
                  <option value="delete">حذف همیشگی</option>
                </>
              ) : (
                <>
                  {can(user, 'posts:all') && <option value="publish">انتشار</option>}
                  <option value="draft">پیش‌نویس</option>
                  <option value="trash">انتقال به زباله‌دان</option>
                </>
              )}
            </select>
            <SubmitButton variant="default">اجرا</SubmitButton>
            <span className="ms-auto text-sm text-muted">{toDigits(res.total, 'fa')} مورد</span>
          </div>
          <div className="neu-card overflow-x-auto p-2" tabIndex={0} role="region" aria-label="جدول">
            <table className="neu-table min-w-[720px]">
              <thead>
                <tr>
                  <th className="w-10"><SelectAll /></th>
                  <th>عنوان</th>
                  <th>نویسنده</th>
                  {type === 'post' && <th className="text-center"><MessageSquare size={15} className="inline" /></th>}
                  <th className="text-center"><Eye size={15} className="inline" /></th>
                  <th>تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {res.rows.map((p) => {
                  const scheduled = p.status === 'published' && p.published_at && Date.parse(p.published_at) > Date.now();
                  const view = href(p.locale, `${type === 'page' ? '' : '/blog'}/${p.slug}`);
                  return (
                    <tr key={p.id} className="group">
                      <td><input type="checkbox" name="ids" value={p.id} className="neu-check" aria-label={`انتخاب ${p.title}`} /></td>
                      <td>
                        <div className="flex items-center gap-3">
                          {p.featured_filename ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={mediaUrl(p.featured_filename) ?? undefined} alt="" className="hidden h-11 w-11 shrink-0 rounded-xl object-cover sm:block" />
                          ) : (
                            <span className="neu-inset-sm hidden h-11 w-11 shrink-0 place-items-center rounded-xl text-subtle sm:grid"><FileText size={16} /></span>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link href={`${base}/${p.id}`} className="font-extrabold hover:text-accent-ink" dir="auto">{p.title}</Link>
                              <LocaleBadge locale={p.locale} />
                              {p.pinned ? <Pin size={13} className="text-accent-ink" /> : null}
                              {p.status !== 'published' && <Status value={p.status} />}
                              {scheduled && <Status value="scheduled" />}
                            </div>
                            <div className="mt-1 flex gap-3 text-xs font-bold text-muted opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                              {inTrash ? (
                                <>
                                  <button formAction={restorePostAction.bind(null, p.id)} className="flex items-center gap-1 hover:text-ink">
                                    <Undo2 size={12} /> بازیابی
                                  </button>
                                </>
                              ) : (
                                <>
                                  <Link href={`${base}/${p.id}`} className="flex items-center gap-1 hover:text-accent-ink"><Pencil size={12} /> ویرایش</Link>
                                  <Link href={`${view}${p.status === 'published' ? '' : '?preview=1'}`} target="_blank" className="flex items-center gap-1 hover:text-accent-ink"><Eye size={12} /> نمایش</Link>
                                  <button formAction={duplicateByIdAction.bind(null, p.id)} className="flex items-center gap-1 hover:text-accent-ink"><Copy size={12} /> رونوشت</button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-sm text-muted">{p.author_name ?? '—'}</td>
                      {type === 'post' && <td className="text-center text-sm tabular-nums">{toDigits(p.comment_count, 'fa')}</td>}
                      <td className="text-center text-sm tabular-nums">{toDigits(p.views, 'fa')}</td>
                      <td className="whitespace-nowrap text-xs text-muted">
                        <div className="font-bold text-ink/80">{p.status === 'published' ? (scheduled ? 'زمان‌بندی' : 'منتشرشده') : 'آخرین ویرایش'}</div>
                        {p.status === 'published' && p.published_at ? formatDate(p.published_at, 'fa') : timeAgo(p.updated_at, 'fa')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </form>
      )}
      <AdminPagination page={res.page} pages={res.pages} href={(n) => qs({ page: n })} />
    </>
  );
}

export async function PostEditScreen({ type, id, searchParams }: { type: PostType; id?: string; searchParams: SP }) {
  const user = await requireUser(type === 'page' ? 'pages' : 'posts:own');
  const sp = await searchParams;
  const post = id ? getPost(Number(id)) : null;
  if (id && (!post || post.type !== type)) notFound();
  if (post && type === 'post' && !can(user, 'posts:all') && post.author_id !== user.id) notFound();
  const terms = post ? postTerms(post.id) : [];
  const media = post?.featured_media_id ? getMedia(post.featured_media_id) : null;
  const label = type === 'page' ? 'برگه' : 'نوشته';
  return (
    <>
      <PageHeader
        title={post ? `ویرایش ${label}` : `افزودن ${label} تازه`}
        actions={
          post ? (
            <Link href={`/admin/${type}s/new`} className="neu-btn"><FilePlus2 size={16} /> {label} تازه</Link>
          ) : (
            <Link href={`/admin/${type}s`} className="neu-btn">همه {label}‌ها</Link>
          )
        }
      />
      <Notice notice={sp.notice} error={sp.error} />
      {post?.status === 'trash' && (
        <div className="neu-inset mb-6 flex items-center gap-3 rounded-2xl p-4 text-sm font-bold text-warning">
          <Trash2 size={17} /> این {label} در زباله‌دان است. با ذخیره، به پیش‌نویس برمی‌گردد.
        </div>
      )}
      <PostEditor
        key={post?.updated_at ?? 'new'}
        type={type}
        post={post ?? null}
        categories={type === 'post' ? listTerms('category', 'all') : []}
        checkedTerms={terms.filter((t) => t.taxonomy === 'category').map((t) => t.id)}
        tags={terms.filter((t) => t.taxonomy === 'tag').map((t) => t.name).join('، ')}
        featured={media ? { id: media.id, url: mediaUrl(media.filename) ?? "" } : null}
        authors={can(user, 'posts:all') ? listUsers().map((u) => ({ id: u.id, name: u.name })) : null}
        revisions={post ? listRevisions(post.id) : []}
        save={savePostAction}
        bulk={trashPostAction}
        duplicate={duplicatePostAction}
        canPublish={type === 'page' || can(user, 'posts:all')}
      />
    </>
  );
}
