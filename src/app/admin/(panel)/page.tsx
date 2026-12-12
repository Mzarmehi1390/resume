import Link from 'next/link';
import { BarChart3, Eye, FileText, FolderKanban, HardDrive, Inbox, MessageSquare, NotebookPen, PenLine, TrendingUp } from 'lucide-react';
import { can, requireUser } from '@/lib/auth';
import { quickDraftAction } from '@/lib/actions/admin/posts';
import { dailyViews, topPaths, totalViews } from '@/lib/repo/analytics';
import { commentCounts, recentComments } from '@/lib/repo/comments';
import { mediaStats } from '@/lib/repo/media';
import { listMessages, messageCounts } from '@/lib/repo/messages';
import { listProjects } from '@/lib/repo/portfolio';
import { recentPosts, statusCounts, topPosts } from '@/lib/repo/posts';
import { getGlobal } from '@/lib/repo/settings';
import { formatBytes, timeAgo, toDigits } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { Card, Empty, LocaleBadge, Notice, PageHeader, Status } from '@/components/admin/ui';

export const metadata = { title: 'پیشخوان' };

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

function ViewsChart({ data }: { data: { day: string; n: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const W = 560;
  const H = 180;
  const step = W / (data.length - 1 || 1);
  const pts = data.map((d, i) => [i * step, H - 16 - (d.n / max) * (H - 40)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  return (
    <div className="neu-inset rounded-3xl p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" preserveAspectRatio="none" role="img" aria-label="نمودار بازدید ۱۴ روز اخیر" style={{ transform: 'scaleX(-1)' }}>
        <defs>
          <linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(var(--accent))" stopOpacity="0.35" />
            <stop offset="100%" stopColor="rgb(var(--accent))" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgb(var(--ink))" strokeOpacity="0.06" />
        ))}
        <path d={area} fill="url(#vg)" />
        <path d={line} fill="none" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.5" fill="rgb(var(--surface))" stroke="rgb(var(--accent))" strokeWidth="2" vectorEffect="non-scaling-stroke">
            <title>{`${new Date(data[i]!.day).toLocaleDateString('fa-IR')} — ${data[i]!.n.toLocaleString('fa-IR')}`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-2 flex justify-between text-[11px] text-subtle">
        {data.filter((_, i) => i % 3 === 0 || i === data.length - 1).map((d) => (
          <span key={d.day}>{new Date(d.day).toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' })}</span>
        ))}
      </div>
    </div>
  );
}

function Stat({ icon, label, value, href, hint }: { icon: React.ReactNode; label: string; value: string; href: string; hint?: string }) {
  return (
    <Link href={href} className="neu-card group flex items-center gap-4 p-5 transition hover:-translate-y-0.5">
      <span className="neu-icon h-12 w-12 shrink-0 text-accent-ink transition group-hover:scale-105">{icon}</span>
      <span className="min-w-0">
        <span className="block text-2xl font-black tabular-nums">{value}</span>
        <span className="block truncate text-xs font-bold text-muted">{label}{hint ? ` · ${hint}` : ''}</span>
      </span>
    </Link>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const posts = statusCounts('post');
  const pages = statusCounts('page');
  const comments = commentCounts();
  const messages = messageCounts();
  const media = mediaStats();
  const views = dailyViews(14);
  const sum14 = views.reduce((a, b) => a + b.n, 0);
  const hour = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'Asia/Tehran' }));
  const greet = hour < 12 ? 'صبح بخیر' : hour < 18 ? 'روز بخیر' : 'عصر بخیر';

  return (
    <>
      <PageHeader title={`${greet}، ${user.name}`} description="نگاهی سریع به وضعیت سایت شما." icon={<BarChart3 size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={<FileText size={20} />} label="نوشته منتشرشده" value={toDigits(posts.published, 'fa')} hint={`${toDigits(posts.draft, 'fa')} پیش‌نویس`} href="/admin/posts" />
        <Stat icon={<FolderKanban size={20} />} label="پروژه" value={toDigits(listProjects('all').length, 'fa')} hint={`${toDigits(pages.published, 'fa')} برگه`} href="/admin/projects" />
        <Stat icon={<MessageSquare size={20} />} label="دیدگاه" value={toDigits(comments.all, 'fa')} hint={comments.pending ? `${toDigits(comments.pending, 'fa')} در انتظار` : undefined} href="/admin/comments" />
        <Stat icon={<Inbox size={20} />} label="پیام" value={toDigits(messages.all, 'fa')} hint={messages.new ? `${toDigits(messages.new, 'fa')} تازه` : undefined} href="/admin/messages" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title={<span className="flex items-center gap-2"><TrendingUp size={18} /> بازدید ۱۴ روز اخیر</span>}
          actions={<span className="neu-chip-inset text-xs">{toDigits(sum14, 'fa')} بازدید · ۳۰ روز: {toDigits(totalViews(30), 'fa')}</span>}
        >
          {getGlobal().analytics ? <ViewsChart data={views} /> : <Empty title="آمار غیرفعال است">از «تنظیمات» فعالش کنید.</Empty>}
        </Card>
        <Card title={<span className="flex items-center gap-2"><Eye size={18} /> پربازدیدترین مسیرها</span>}>
          <ul className="grid grid-cols-1 gap-2.5 [&>li]:min-w-0">
            {topPaths(30, 7).map((p) => (
              <li key={p.path} className="neu-inset-sm flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-sm">
                <span className="min-w-0 truncate font-mono text-xs" dir="ltr" title={safeDecode(p.path)}>{safeDecode(p.path)}</span>
                <span className="font-bold tabular-nums">{toDigits(p.n, 'fa')}</span>
              </li>
            ))}
            {!topPaths(30, 1).length && <li className="text-sm text-muted">هنوز بازدیدی ثبت نشده.</li>}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {can(user, 'posts:own') && (
          <Card title={<span className="flex items-center gap-2"><NotebookPen size={18} /> پیش‌نویس سریع</span>}>
            <form action={quickDraftAction} className="grid gap-4">
              <input name="title" placeholder="عنوان" className="neu-input" required />
              <textarea name="content" rows={5} placeholder="چه چیزی در ذهن دارید؟" className="neu-input" />
              <div className="flex items-center gap-3">
                <select name="locale" className="neu-input !w-auto" aria-label="زبان">
                  <option value="fa">فارسی</option>
                  <option value="en">English</option>
                </select>
                <SubmitButton className="flex-1">ذخیره پیش‌نویس</SubmitButton>
              </div>
            </form>
          </Card>
        )}

        <Card title={<span className="flex items-center gap-2"><PenLine size={18} /> آخرین نوشته‌ها</span>} actions={<Link href="/admin/posts" className="text-xs font-bold text-accent-ink">همه</Link>}>
          <ul className="grid grid-cols-1 gap-3 [&>li]:min-w-0">
            {recentPosts(5).map((p) => (
              <li key={p.id} className="flex items-center gap-3 text-sm">
                <Link href={`/admin/posts/${p.id}`} className="min-w-0 flex-1 truncate font-bold hover:text-accent-ink" dir="auto">{p.title}</Link>
                <LocaleBadge locale={p.locale} />
                {p.status !== 'published' && <Status value={p.status} />}
                <span className="shrink-0 text-xs text-subtle">{timeAgo(p.updated_at, 'fa')}</span>
              </li>
            ))}
          </ul>
          <div className="neu-divider my-5" />
          <p className="mb-3 text-xs font-bold text-muted">پربازدیدترین‌ها</p>
          <ul className="grid grid-cols-1 gap-2 [&>li]:min-w-0">
            {topPosts(4).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate" dir="auto">{p.title}</span>
                <span className="shrink-0 text-xs font-bold tabular-nums text-muted">{toDigits(p.views, 'fa')}</span>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid content-start gap-6">
          {can(user, 'comments') && (
            <Card title={<span className="flex items-center gap-2"><MessageSquare size={18} /> دیدگاه‌های اخیر</span>} actions={<Link href="/admin/comments" className="text-xs font-bold text-accent-ink">مدیریت</Link>}>
              <ul className="grid grid-cols-1 gap-3 [&>li]:min-w-0">
                {recentComments(4).map((c) => (
                  <li key={c.id} className="text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{c.author_name}</span>
                      {c.status === 'pending' && <Status value="pending" />}
                      <span className="ms-auto text-xs text-subtle">{timeAgo(c.created_at, 'fa')}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-muted" dir="auto">{c.content}</p>
                  </li>
                ))}
                {!recentComments(1).length && <li className="text-sm text-muted">دیدگاهی نیست.</li>}
              </ul>
            </Card>
          )}
          {can(user, 'messages') && (
            <Card title={<span className="flex items-center gap-2"><Inbox size={18} /> پیام‌های تازه</span>} actions={<Link href="/admin/messages" className="text-xs font-bold text-accent-ink">صندوق</Link>}>
              <ul className="grid grid-cols-1 gap-3 [&>li]:min-w-0">
                {listMessages('new', '', 1, 4).rows.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/messages/${m.id}`} className="block text-sm hover:text-accent-ink">
                      <span className="font-bold">{m.name}</span> <span className="text-muted">— {m.subject || 'بدون موضوع'}</span>
                    </Link>
                  </li>
                ))}
                {!messages.new && <li className="text-sm text-muted">پیام خوانده‌نشده‌ای ندارید.</li>}
              </ul>
            </Card>
          )}
          {can(user, 'media') && (
            <Link href="/admin/media" className="neu-card flex items-center gap-4 p-5">
              <span className="neu-icon h-11 w-11"><HardDrive size={18} /></span>
              <span className="text-sm"><b>{toDigits(media.n, 'fa')}</b> فایل رسانه · {formatBytes(media.bytes)}</span>
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
