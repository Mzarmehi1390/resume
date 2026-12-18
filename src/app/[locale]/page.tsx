import { Hero } from '@/components/site/sections/hero';
import { About, Services } from '@/components/site/sections/about';
import { Skills } from '@/components/site/sections/skills';
import { ExperienceSection } from '@/components/site/sections/experience';
import { BlogSection, ProjectsSection, TestimonialsSection } from '@/components/site/sections/showcase';
import { ContactSection } from '@/components/site/sections/contact-section';
import { JsonLd } from '@/components/site/json-ld';
import { getSite } from '@/lib/site';
import { graph, personId, personNode, webPageNode, websiteNode } from '@/lib/seo';
import type { Locale } from '@/lib/types';
import { listExperience, listProjects, listServices, listSkills, listTestimonials } from '@/lib/repo/portfolio';
import { getLiveBySlug, publicListPosts } from '@/lib/repo/posts';

export default async function Home({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ contact?: string }> }) {
  const { locale } = await params;
  const { contact } = await searchParams;
  const site = getSite(locale);
  const s = site.global.sections;
  const skills = listSkills();
  const projects = listProjects(locale, true);
  const featured = projects.filter((p) => p.featured);
  const jsonLd = graph(
    websiteNode(site),
    personNode(site, skills.map((x) => x.name)),
    webPageNode(site, {
      path: '/',
      name: `${site.general.siteName} — ${site.profile.role}`,
      description: site.profile.headline || site.general.description,
      type: 'ProfilePage',
      mainEntity: personId(),
    }),
  );
  return (
    <>
      <JsonLd data={jsonLd} />
      <Hero site={site} skills={skills} />
      {s.about && <About site={site} hasAboutPage={!!getLiveBySlug('page', locale, 'about')} />}
      {s.services && <Services site={site} services={listServices(locale)} />}
      {s.skills && <Skills locale={locale} skills={skills} />}
      {s.experience && <ExperienceSection locale={locale} items={listExperience(locale)} />}
      {s.projects && <ProjectsSection locale={locale} projects={(featured.length ? featured : projects).slice(0, 6)} />}
      {s.testimonials && <TestimonialsSection locale={locale} items={listTestimonials(locale, true)} />}
      {s.blog && <BlogSection locale={locale} posts={publicListPosts(locale, { perPage: 3 }).rows} />}
      {s.contact && <ContactSection site={site} status={contact} />}
    </>
  );
}
