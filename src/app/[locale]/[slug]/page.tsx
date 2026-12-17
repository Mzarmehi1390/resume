import { notFound, redirect } from 'next/navigation';
import { PageHero } from '@/components/site/cards';
import { JsonLd } from '@/components/site/json-ld';
import { dict, href } from '@/lib/i18n';
import { getAnyBySlug, getLiveBySlug } from '@/lib/repo/posts';
import { can, currentUser } from '@/lib/auth';
import { getSite, pageMeta } from '@/lib/site';
import { breadcrumbNode, graph, webPageNode } from '@/lib/seo';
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
    imageWidth: r.page.featured_width ?? undefined,
    imageHeight: r.page.featured_height ?? undefined,
    noindex: r.isPreview,
    hasAlternate: !!getLiveBySlug('page', locale === 'fa' ? 'en' : 'fa', r.page.slug),
    modifiedTime: r.page.updated_at,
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
  const site = getSite(locale);
  const path = `/${page.slug}`;
  const jsonLd = graph(
    breadcrumbNode(locale, [{ name: site.general.siteName, path: '/' }, { name: page.title, path }]),
    webPageNode(site, {
      path,
      name: page.title,
      description: page.excerpt || page.meta_description,
      image: img,
      dateModified: page.updated_at,
      hasBreadcrumb: true,
    }),
  );
  return (
    <>
      <JsonLd data={jsonLd} />
      {isPreview && <p className="neu-inset container-site mt-8 max-w-3xl rounded-2xl p-4 text-center text-sm font-bold text-warning">{dict(locale).draftPreview}</p>}
      <PageHero title={page.title} intro={page.excerpt} />
      <div className={cn('container-site pt-14', !wide && 'max-w-4xl')}>
        {img && <img src={img} alt={page.featured_alt ?? ''} width={1200} height={525} loading="eager" fetchPriority="high" decoding="async" className="neu-lg mb-12 aspect-[16/7] w-full object-cover p-2" />}
        <div className="neu-lg p-6 sm:p-12">
          <div className="prose-neu" dangerouslySetInnerHTML={{ __html: sanitizeRich(page.content) }} />
        </div>
      </div>
    </>
  );
}
