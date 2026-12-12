import { Menu } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { saveMenuAction } from '@/lib/actions/admin/site';
import { listMenu } from '@/lib/repo/menus';
import { livePages } from '@/lib/repo/posts';
import { MenuEditor } from '@/components/admin/menu-editor';
import { LocaleTabs, Notice, PageHeader, Tabs } from '@/components/admin/ui';

export const metadata = { title: 'منوها' };

export default async function Menus({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('appearance');
  const sp = await searchParams;
  const locale = sp.locale === 'en' ? 'en' : 'fa';
  const location = sp.location === 'footer' ? 'footer' : 'header';
  const items = listMenu(locale, location);
  const fa = locale === 'fa';
  const sections: [string, string, string][] = [
    ['/#about', 'درباره من', 'About'], ['/#services', 'خدمات', 'Services'], ['/#skills', 'مهارت‌ها', 'Skills'], ['/#experience', 'سوابق', 'Experience'],
    ['/projects', 'پروژه‌ها', 'Projects'], ['/blog', 'وبلاگ', 'Blog'], ['/resume', 'رزومه', 'Resume'], ['/#contact', 'تماس', 'Contact'],
  ];
  const prefix = ''; // menu paths are locale-agnostic; the site adds /en automatically
  const suggestions = [
    ...sections.map(([h, f, e]) => ({ label: fa ? f : e, href: h.startsWith('/#') ? h : `${prefix}${h}` })),
    ...livePages(locale).map((p) => ({ label: p.title, href: `${prefix}/${p.slug}` })),
  ];
  return (
    <>
      <PageHeader title="منوها" description="پیوندهای سربرگ و پانویس را برای هر زبان بچینید." icon={<Menu size={20} />} />
      <div className="flex flex-wrap gap-3">
        <LocaleTabs active={locale} base={`/admin/menus?location=${location}`} />
        <Tabs active={location} items={[{ key: 'header', label: 'منوی سربرگ', href: `/admin/menus?locale=${locale}&location=header` }, { key: 'footer', label: 'منوی پانویس', href: `/admin/menus?locale=${locale}&location=footer` }]} />
      </div>
      <Notice notice={sp.notice} error={sp.error} />
      <MenuEditor
        key={`${locale}-${location}-${items.map((i) => i.id).join(',')}`}
        initial={items.map((i) => ({ label: i.label, href: i.href, new_tab: !!i.new_tab }))}
        suggestions={suggestions}
        locale={locale}
        location={location}
        action={saveMenuAction}
      />
      <p className="neu-help mt-4">نشانی‌های داخلی را بدون پیشوند زبان بنویسید (مثلاً <code dir="ltr">/blog</code> یا <code dir="ltr">/#about</code>)؛ نسخه انگلیسی خودکار <code dir="ltr">/en</code> می‌گیرد.</p>
    </>
  );
}
