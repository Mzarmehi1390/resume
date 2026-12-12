import Link from 'next/link';
import { Download, Inbox, Search, Star } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { messageAction } from '@/lib/actions/admin/content';
import { listMessages, messageCounts } from '@/lib/repo/messages';
import type { MessageStatus } from '@/lib/types';
import { cn, timeAgo, toDigits } from '@/lib/utils';
import { SelectAll, SubmitButton } from '@/components/admin/client';
import { AdminPagination, Empty, LocaleBadge, Notice, PageHeader, Tabs } from '@/components/admin/ui';

export const metadata = { title: 'پیام‌ها' };

export default async function Messages({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('messages');
  const sp = await searchParams;
  const filter = (['new', 'read', 'archived', 'starred'].includes(sp.f ?? '') ? sp.f : 'all') as MessageStatus | 'all' | 'starred';
  const res = listMessages(filter, sp.q ?? '', Number(sp.page) || 1, 25);
  const counts = messageCounts();
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ f: sp.f, q: sp.q, page: sp.page, ...patch })) if (v && v !== 'all') p.set(k, String(v));
    return `/admin/messages${p.size ? `?${p}` : ''}`;
  };
  return (
    <>
      <PageHeader
        title="صندوق پیام‌ها"
        description="پیام‌هایی که از فرم تماس سایت دریافت شده‌اند."
        icon={<Inbox size={20} />}
        actions={<a href="/api/admin/export?kind=messages" className="neu-btn"><Download size={16} /> خروجی CSV</a>}
      />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="flex flex-wrap items-start gap-3">
        <Tabs
          active={filter}
          items={[
            { key: 'all', label: 'همه', count: counts.all, href: qs({ f: undefined, page: undefined }) },
            { key: 'new', label: 'خوانده‌نشده', count: counts.new, href: qs({ f: 'new', page: undefined }) },
            { key: 'starred', label: 'ستاره‌دار', count: counts.starred, href: qs({ f: 'starred', page: undefined }) },
            { key: 'archived', label: 'بایگانی', count: counts.archived, href: qs({ f: 'archived', page: undefined }) },
          ]}
        />
        <form className="relative ms-auto w-full sm:w-72" action="/admin/messages">
          {sp.f && <input type="hidden" name="f" value={sp.f} />}
          <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={sp.q} placeholder="جستجوی پیام‌ها…" className="neu-input !ps-10" />
        </form>
      </div>
      {res.rows.length === 0 ? (
        <Empty title="صندوق خالی است" icon={<Inbox size={26} />}>پیام‌های فرم تماس اینجا نمایش داده می‌شوند.</Empty>
      ) : (
        <form action={messageAction}>
          <input type="hidden" name="back" value={qs({})} />
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <select name="bulk" defaultValue="" className="neu-input !w-auto" aria-label="کار گروهی">
              <option value="" disabled>کارهای گروهی</option>
              <option value="read">علامت خوانده‌شده</option>
              <option value="unread">علامت خوانده‌نشده</option>
              <option value="star">ستاره</option>
              {filter === 'archived' ? <option value="restore">خروج از بایگانی</option> : <option value="archive">بایگانی</option>}
              <option value="delete">حذف همیشگی</option>
            </select>
            <SubmitButton variant="default">اجرا</SubmitButton>
            <label className="ms-3 flex items-center gap-2 text-sm font-bold text-muted"><SelectAll /> انتخاب همه</label>
          </div>
          <ul className="neu-card divide-y divide-ink/5 overflow-hidden p-2">
            {res.rows.map((m) => (
              <li key={m.id} className={cn('flex items-center gap-4 rounded-2xl px-3 py-3.5 transition hover:bg-ink/[0.02]', m.status === 'new' && 'font-extrabold')}>
                <input type="checkbox" name="ids" value={m.id} className="neu-check" aria-label="انتخاب" />
                <Star size={16} className={m.starred ? 'fill-warning text-warning' : 'text-subtle'} aria-label={m.starred ? 'ستاره‌دار' : undefined} />
                <Link href={`/admin/messages/${m.id}`} className="grid min-w-0 flex-1 gap-0.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4">
                  <span className="flex items-center gap-2 truncate">
                    {m.status === 'new' && <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />}
                    {m.name}
                  </span>
                  <span className="truncate text-sm">
                    <span dir="auto">{m.subject || 'بدون موضوع'}</span>
                    <span className="font-normal text-muted"> — {m.body.slice(0, 120)}</span>
                  </span>
                </Link>
                <LocaleBadge locale={m.locale} />
                <span className="hidden shrink-0 text-xs font-normal text-subtle sm:block">{timeAgo(m.created_at, 'fa')}</span>
              </li>
            ))}
          </ul>
        </form>
      )}
      <AdminPagination page={res.page} pages={res.pages} href={(n) => qs({ page: n })} />
    </>
  );
}
