import { About } from '@/components/sections/about';
import { Contact } from '@/components/sections/contact';
import { Experience } from '@/components/sections/experience';
import { Hero } from '@/components/sections/hero';
import { Projects } from '@/components/sections/projects';
import { Skills } from '@/components/sections/skills';
import { Testimonials } from '@/components/sections/testimonials';
import { SiteShell } from '@/components/views/site-shell';
import { getContent } from '@/lib/content';
import { translator } from '@/lib/i18n';
import type { Locale } from '@/types/content';

interface HomeViewProps {
  readonly locale: Locale;
}

/** The whole public page, assembled from the content files. */
export async function HomeView({ locale }: HomeViewProps) {
  const content = await getContent(locale);
  const t = translator(locale);

  return (
    <SiteShell locale={locale}>
      <Hero profile={content.profile} locale={locale} t={t} printLabel={t('printResume')} />
      <About profile={content.profile} site={content.site} t={t} />
      <Skills profile={content.profile} t={t} />
      <Experience experience={content.profile.experience} t={t} />
      <Projects profile={content.profile} locale={locale} t={t} />
      <Testimonials testimonials={content.site.testimonials} t={t} />
      <Contact profile={content.profile} locale={locale} t={t} />
    </SiteShell>
  );
}
