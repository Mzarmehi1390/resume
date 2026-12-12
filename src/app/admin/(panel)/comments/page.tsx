import Link from 'next/link';
import { MessageSquare, Search } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { bulkCommentsAction, editCommentAction, replyCommentAction } from '@/lib/actions/admin/content';
import { href } from '@/lib/i18n';
import { adminListComments, commentCounts } from '@/lib/repo/comments';
import type { CommentStatus } from '@/lib/types';
import { formatDateTime, toDigits } from '@/lib/utils';
import { SelectAll, SubmitButton } from '@/components/admin/client';
import { AdminPagination, Empty, Notice, PageHeader, Status, Tabs } from '@/components/admin/ui';

export const metadata = { title: 'دیدگاه‌ها' };

function initials(n: string) {
  return n.trim().slice(0, 1).toUpperCase() || '?';
}

export default async function Comments({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('comments');
  const sp = await searchParams;
  const status = (['pending', 'approved', 'spam', 'trash'].includes(sp.status ?? '') ? sp.status : 'all') as CommentStatus | 'all';
  const res = adminListComments(status, sp.q ?? '', Number(sp.page) || 1, 20);
  const counts = commentCounts();
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ status: sp.status, q: sp.q, page: sp.page, ...patch })) if (v && v !== 'all') p.set(k, String(v));
    return `/admin/comments${p.size ? `?${p}` : ''}`;
  };
  const back = qs({});

  return (
    <>
      <PageHeader title="دیدگاه‌ها" description="بررسی، پاسخ و مدیریت دیدگاه‌های خوانندگان." icon={<MessageSquare size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="flex flex-wrap items-start gap-3">
        <Tabs
          active={status}
          items={[
            { key: 'all', label: 'همه', count: counts.all, href: qs({ status: undefined, page: undefined }) },
            { key: 'pending', label: 'در انتظار', count: counts.pending, href: qs({ status: 'pending', page: undefined }) },
            { key: 'approved', label: 'تأییدشده', count: counts.approved, href: qs({ status: 'approved', page: undefined }) },
            { key: 'spam', label: 'جفنگ', count: counts.spam, href: qs({ status: 'spam', page: undefined }) },
            { key: 'trash', label: 'زباله‌دان', count: counts.trash, href: qs({ status: 'trash', page: undefined }) },
          ]}
        />
        <form className="relative ms-auto w-full sm:w-72" action="/admin/comments">
          {sp.status && <input type="hidden" name="status" value={sp.status} />}
          <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={sp.q} placeholder="جستجوی دیدگاه‌ها…" className="neu-input !ps-10" />
        </form>
      </div>

      {res.rows.length === 0 ? (
        <Empty title="دیدگاهی اینجا نیست" icon={<MessageSquare size={26} />} />
      ) : (
        <>
          <form action={bulkCommentsAction} id="bulk-comments" className="mb-4 flex flex-wrap items-center gap-2">
            <input type="hidden" name="back" value={back} />
            <select name="bulk" defaultValue="" className="neu-input !w-auto" aria-label="کار گروهی">
              <option value="" disabled>کارهای گروهی</option>
              <option value="approve">تأیید</option>
              <option value="unapprove">لغو تأیید</option>
              <option value="spam">جفنگ</option>
              <option value="trash">زباله‌دان</option>
              {(status === 'trash' || status === 'spam') && <option value="restore">بازیابی</option>}
              {(status === 'trash' || status === 'spam') && <option value="delete">حذف همیشگی</option>}
            </select>
            <SubmitButton variant="default">اجرا</SubmitButton>
            <label className="ms-3 flex items-center gap-2 text-sm font-bold text-muted"><SelectAll scope="document" /> انتخاب همه</label>
            <span className="ms-auto text-sm text-muted">{toDigits(res.total, 'fa')} دیدگاه</span>
          </form>
          <ul className="grid gap-4">
            {res.rows.map((c) => (
              <li key={c.id} className={`neu-card p-5 ${c.status === 'pending' ? 'ring-1 ring-warning/40' : ''}`}>
                <div className="flex flex-wrap items-start gap-4">
                  <input type="checkbox" name="ids" value={c.id} form="bulk-comments" className="neu-check mt-3" aria-label="انتخاب" />
                  <span className="neu-icon h-11 w-11 shrink-0 font-black text-accent-ink">{initials(c.author_name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-extrabold">{c.author_name}</span>
                      {c.user_id && <span className="neu-chip-inset !py-0 !text-[10px]">مدیر</span>}
                      <a href={`mailto:${c.author_email}`} className="text-xs text-muted hover:text-accent-ink" dir="ltr">{c.author_email}</a>
                      <Status value={c.status} />
                    </div>
                    <p className="mt-1 text-xs text-subtle">
                      {formatDateTime(c.created_at, 'fa')} · در پاسخ به{' '}
                      <Link href={`${href(c.post_locale ?? 'fa', `/blog/${c.post_slug}`)}#comment-${c.id}`} target="_blank" className="font-bold text-muted hover:text-accent-ink" dir="auto">{c.post_title}</Link>
                    </p>
                    <p className="mt-3 whitespace-pre-line text-[15px] leading-8" dir="auto">{c.content}</p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {[
                        c.status !== 'approved' && c.status !== 'trash' && ['approve', 'تأیید', 'text-success'],
                        c.status === 'approved' && ['unapprove', 'لغو تأیید', ''],
                        c.status !== 'spam' && c.status !== 'trash' && ['spam', 'جفنگ', 'text-warning'],
                        c.status !== 'trash' && ['trash', 'زباله‌دان', 'text-danger'],
                        (c.status === 'trash' || c.status === 'spam') && ['restore', 'بازیابی', ''],
                        (c.status === 'trash' || c.status === 'spam') && ['delete', 'حذف همیشگی', 'text-danger'],
                      ]
                        .filter((x): x is [string, string, string] => !!x)
                        .map(([bulk, text, cls]) => (
                          <form key={bulk} action={bulkCommentsAction}>
                            <input type="hidden" name="ids" value={c.id} />
                            <input type="hidden" name="back" value={back} />
                            <SubmitButton name="bulk" value={bulk} variant="default" className={`neu-btn-sm ${cls}`}>{text}</SubmitButton>
                          </form>
                        ))}
                    </div>

                    {c.status !== 'trash' && c.status !== 'spam' && (
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        <details className="neu-inset-sm rounded-2xl p-3">
                          <summary className="cursor-pointer text-sm font-bold text-accent-ink">پاسخ</summary>
                          <form action={replyCommentAction} className="mt-3 grid gap-3">
                            <input type="hidden" name="parent" value={c.id} />
                            <input type="hidden" name="back" value={back} />
                            <textarea name="content" rows={3} required className="neu-input" placeholder="پاسخ شما (با نام شما منتشر و خودکار تأیید می‌شود)" />
                            <SubmitButton className="neu-btn-sm w-fit">ارسال پاسخ</SubmitButton>
                          </form>
                        </details>
                        <details className="neu-inset-sm rounded-2xl p-3">
                          <summary className="cursor-pointer text-sm font-bold text-muted">ویرایش متن</summary>
                          <form action={editCommentAction} className="mt-3 grid gap-3">
                            <input type="hidden" name="id" value={c.id} />
                            <input type="hidden" name="back" value={back} />
                            <textarea name="content" rows={3} defaultValue={c.content} required className="neu-input" dir="auto" />
                            <SubmitButton variant="default" className="neu-btn-sm w-fit">ذخیره</SubmitButton>
                          </form>
                        </details>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <AdminPagination page={res.page} pages={res.pages} href={(n) => qs({ page: n })} />
    </>
  );
}
