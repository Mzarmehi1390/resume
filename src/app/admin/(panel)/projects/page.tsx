import Link from 'next/link';
import { FolderKanban, Plus, Star } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { href } from '@/lib/i18n';
import { listProjects } from '@/lib/repo/portfolio';
import { mediaUrl, toDigits } from '@/lib/utils';
import { Empty, LocaleBadge, Notice, PageHeader, Status, Tabs } from '@/components/admin/ui';

export const metadata = { title: 'پروژه‌ها' };

export default async function Projects({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const locale = sp.locale === 'fa' || sp.locale === 'en' ? sp.locale : 'all';
  const rows = listProjects(locale);
  return (
    <>
      <PageHeader title="پروژه‌ها" description="نمونه‌کارهایی که در صفحه اصلی و بخش پروژه‌ها نمایش داده می‌شوند." icon={<FolderKanban size={20} />} actions={<Link href="/admin/projects/new" className="neu-btn-primary"><Plus size={17} /> پروژه تازه</Link>} />
      <Notice notice={sp.notice} error={sp.error} />
      <Tabs active={locale} items={[{ key: 'all', label: 'همه', href: '/admin/projects' }, { key: 'fa', label: 'فارسی', href: '/admin/projects?locale=fa' }, { key: 'en', label: 'English', href: '/admin/projects?locale=en' }]} />
      {rows.length === 0 ? (
        <Empty title="هنوز پروژه‌ای ندارید"><Link href="/admin/projects/new" className="font-bold text-accent-ink">اولین پروژه را اضافه کنید</Link></Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => (
            <Link key={p.id} href={`/admin/projects/${p.id}`} className="neu-card group overflow-hidden p-2 transition hover:-translate-y-1">
              <div className="neu-inset relative aspect-[16/9] overflow-hidden rounded-[20px]">
                {p.cover_filename ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(p.cover_filename) ?? undefined} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-3xl font-black text-accent-ink/40">{p.title.slice(0, 2)}</span>
                )}
                {p.featured ? <span className="absolute end-3 top-3 neu-chip !py-1 text-xs"><Star size={12} className="fill-warning text-warning" /> ویژه</span> : null}
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2">
                  <h3 className="min-w-0 flex-1 truncate text-base group-hover:text-accent-ink" dir="auto">{p.title}</h3>
                  <LocaleBadge locale={p.locale} />
                  {p.status === 'draft' && <Status value="draft" />}
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-muted" dir="auto">{p.summary}</p>
                <div className="mt-3 flex items-center justify-between text-xs text-subtle">
                  <span dir="auto">{p.category} · {p.year}</span>
                  <span>ترتیب {toDigits(p.sort, 'fa')}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      <p className="mt-8 text-center text-sm text-muted">
        <a href={href('fa', '/projects')} target="_blank" className="font-bold hover:text-accent-ink">مشاهده صفحه پروژه‌ها در سایت ←</a>
      </p>
    </>
  );
}
