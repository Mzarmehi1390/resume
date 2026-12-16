import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/site/cards';
import { dict, href } from '@/lib/i18n';
import { getAnyBySlug, getLiveBySlug } from '@/lib/repo/posts';
import { can, currentUser } from '@/lib/auth';
import { pageMeta } from '@/lib/site';
import { sanitizeRich } from '@/lib/sanitize';
import type { Locale } from '@/lib/types';
import { cn, decodeSlug, mediaUrl } from '@/lib/utils';

type P = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<{ preview?: string }> };

async function load(locale: Locale, slug: string, preview?: string) {
  const s = decodeSlug(slug);
  const live = getLiveBySlug('page', locale, s);
  if (live) return { page: live, isPreview: false };
  if (preview && can(await currentUser(), 'pages')) {
    const any = getAnyBySlug('page', locale, s);
    if (any) return { page: any, isPreview: true };
  }
  return null;
}

export async function generateMetadata({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const r = await load(locale, slug, (await searchParams).preview);
  if (!r) return {};
  return pageMeta(locale, `/${r.page.slug}`, {
    title: r.page.meta_title || r.page.title,
    description: r.page.meta_description || r.page.excerpt,
    image: mediaUrl(r.page.featured_filename),
    noindex: r.isPreview,
  });
}

export default async function CmsPage({ params, searchParams }: P) {
  const { locale, slug } = await params;
  const r = await load(locale, slug, (await searchParams).preview);
  if (!r) {
    if (getLiveBySlug('page', (locale === 'fa' ? 'en' : 'fa'), decodeSlug(slug))) redirect(href(locale, '/'));
    notFound();
  }
  const { page, isPreview } = r;
  const img = mediaUrl(page.featured_filename);
  const wide = page.template === 'full-width';
  return (
    <>
      {isPreview && <p className="neu-inset container-site mt-8 max-w-3xl rounded-2xl p-4 text-center text-sm font-bold text-warning">{dict(locale).draftPreview}</p>}
      <PageHero title={page.title} intro={page.excerpt} />
      <div className={cn('container-site pt-14', !wide && 'max-w-4xl')}>
        {img && <img src={img} alt={page.featured_alt ?? ''} className="neu-lg mb-12 aspect-[16/7] w-full object-cover p-2" />}
        <div className="neu-lg p-6 sm:p-12">
          <div className="prose-neu" dangerouslySetInnerHTML={{ __html: sanitizeRich(page.content) }} />
        </div>
      </div>
    </>
  );
}
