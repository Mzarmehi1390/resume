import type { ReactNode } from 'react';

import { Footer } from '@/components/layout/footer';
import { Header } from '@/components/layout/header';
import { getContent } from '@/lib/content';
import { localePath, otherLocale, translator } from '@/lib/i18n';
import type { Locale } from '@/types/content';

/**
 * The public chrome for every page: header, main landmark, footer.
 * Each view supplies only its content, so navigation and metadata stay in one
 * place no matter how many pages are added.
 */
export async function SiteShell({
  locale,
  children,
}: {
  readonly locale: Locale;
  readonly children: ReactNode;
}) {
  const content = await getContent(locale);
  const t = translator(locale);
  const language = otherLocale(locale);

  const navigation = content.site.navigation.map((link) => ({
    label: link.label,
    href: localePath(locale, link.href),
  }));

  return (
    <>
      <Header
        navigation={navigation}
        brand={content.profile.name}
        initials={content.profile.name.slice(0, 2)}
        contactHref={localePath(locale, '/#contact')}
        contactLabel={t('contactLabel')}
        languageHref={localePath(language, '/')}
        languageLabel={language === 'fa' ? 'فا' : 'EN'}
        menuLabel={t('openMenu')}
        closeLabel={t('closeMenu')}
        themeLabels={{ light: t('switchToLight'), dark: t('switchToDark') }}
      />

      <main id="main">{children}</main>

      <Footer
        profile={content.profile}
        site={content.site}
        navigation={navigation}
        t={t}
        contactHref={localePath(locale, '/#contact')}
      />
    </>
  );
}
