import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Archive, ArrowRight, Mail, Reply, Star, Trash2 } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { messageAction } from '@/lib/actions/admin/content';
import { getMessage, setMessageStatus } from '@/lib/repo/messages';
import { formatDateTime } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { LocaleBadge, Notice, Status } from '@/components/admin/ui';

export const metadata = { title: 'پیام' };

export default async function MessageView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('messages');
  const m = getMessage(Number((await params).id));
  if (!m) notFound();
  if (m.status === 'new') {
    setMessageStatus([m.id], 'read');
    m.status = 'read';
  }
  const sp = await searchParams;
  const back = `/admin/messages/${m.id}`;
  const reply = `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || ''}`)}&body=${encodeURIComponent(`\n\n---\n${m.name} (${formatDateTime(m.created_at, m.locale)}):\n${m.body}`)}`;
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/messages" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-muted hover:text-accent-ink"><ArrowRight size={16} /> بازگشت به صندوق</Link>
      <Notice notice={sp.notice} error={sp.error} />
      <article className="neu-card p-6 sm:p-8">
        <header className="flex flex-wrap items-start gap-4">
          <span className="neu-icon h-14 w-14 shrink-0 text-lg font-black text-accent-ink">{m.name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl" dir="auto">{m.subject || 'بدون موضوع'}</h1>
            <p className="mt-1 text-sm">
              <b>{m.name}</b> · <a href={`mailto:${m.email}`} className="text-muted hover:text-accent-ink" dir="ltr">{m.email}</a>
            </p>
            <p className="mt-1 flex items-center gap-2 text-xs text-subtle">{formatDateTime(m.created_at, 'fa')} <LocaleBadge locale={m.locale} /> <Status value={m.status} /></p>
          </div>
        </header>
        <div className="neu-inset mt-6 whitespace-pre-line rounded-3xl p-6 text-[15px] leading-8" dir="auto">{m.body}</div>
        <div className="mt-6 flex flex-wrap gap-2">
          <a href={reply} className="neu-btn-primary"><Reply size={16} /> پاسخ با ایمیل</a>
          {[
            ['star', m.starred ? 'برداشتن ستاره' : 'ستاره', <Star key="s" size={15} className={m.starred ? 'fill-warning text-warning' : ''} />],
            ['unread', 'خوانده‌نشده', <Mail key="m" size={15} />],
            [m.status === 'archived' ? 'restore' : 'archive', m.status === 'archived' ? 'خروج از بایگانی' : 'بایگانی', <Archive key="a" size={15} />],
          ].map(([bulk, text, icon]) => (
            <form key={bulk as string} action={messageAction}>
              <input type="hidden" name="ids" value={m.id} />
              <input type="hidden" name="back" value={bulk === 'unread' ? '/admin/messages' : back} />
              <SubmitButton name="bulk" value={bulk as string} variant="default">{icon} {text}</SubmitButton>
            </form>
          ))}
          <form action={messageAction} className="ms-auto">
            <input type="hidden" name="ids" value={m.id} />
            <SubmitButton name="bulk" value="delete" variant="default" className="text-danger" confirm="این پیام برای همیشه حذف شود؟"><Trash2 size={15} /> حذف</SubmitButton>
          </form>
        </div>
      </article>
    </div>
  );
}
