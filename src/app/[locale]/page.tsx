import { Hero } from '@/components/site/sections/hero';
import { About, Services } from '@/components/site/sections/about';
import { Skills } from '@/components/site/sections/skills';
import { ExperienceSection } from '@/components/site/sections/experience';
import { BlogSection, ProjectsSection, TestimonialsSection } from '@/components/site/sections/showcase';
import { ContactSection } from '@/components/site/sections/contact-section';
import { getSite } from '@/lib/site';
import type { Locale } from '@/lib/types';
import { listExperience, listProjects, listServices, listSkills, listTestimonials } from '@/lib/repo/portfolio';
import { getLiveBySlug, publicListPosts } from '@/lib/repo/posts';
import { siteUrl } from '@/lib/utils';
import { href } from '@/lib/i18n';

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const site = getSite(locale);
  const s = site.global.sections;
  const skills = listSkills();
  const projects = listProjects(locale, true);
  const featured = projects.filter((p) => p.featured);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: site.profile.name,
      jobTitle: site.profile.role,
      description: site.profile.bio,
      email: site.global.email || undefined,
      url: `${siteUrl()}${href(locale, '/')}`,
      sameAs: site.global.socials.map((x) => x.href).filter((h) => h.startsWith('http')),
      knowsAbout: skills.map((x) => x.name),
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <Hero site={site} skills={skills} />
      {s.about && <About site={site} hasAboutPage={!!getLiveBySlug('page', locale, 'about')} />}
      {s.services && <Services site={site} services={listServices(locale)} />}
      {s.skills && <Skills locale={locale} skills={skills} />}
      {s.experience && <ExperienceSection locale={locale} items={listExperience(locale)} />}
      {s.projects && <ProjectsSection locale={locale} projects={(featured.length ? featured : projects).slice(0, 6)} />}
      {s.testimonials && <TestimonialsSection locale={locale} items={listTestimonials(locale, true)} />}
      {s.blog && <BlogSection locale={locale} posts={publicListPosts(locale, { perPage: 3 }).rows} />}
      {s.contact && <ContactSection site={site} />}
    </>
  );
}
