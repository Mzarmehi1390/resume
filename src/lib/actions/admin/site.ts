'use server';
import { requireUser } from '@/lib/auth';
import { audit } from '@/lib/repo/audit';
import { replaceMenu } from '@/lib/repo/menus';
import { getGlobal, saveGeneral, saveGlobal } from '@/lib/repo/settings';
import { ACCENTS, SECTION_KEYS, type AccentName, type SectionKey } from '@/lib/types';
import { bool, go, locale, num, refreshSite, str } from './_util';
import { isSafeHref } from '@/lib/utils';

export async function saveAppearanceAction(form: FormData) {
  const user = await requireUser('appearance');
  const accent = str(form, 'accent') as AccentName;
  const theme = str(form, 'defaultTheme');
  saveGlobal({
    accent: ACCENTS.includes(accent) ? accent : getGlobal().accent,
    defaultTheme: theme === 'dark' || theme === 'system' ? theme : 'light',
    showAvailability: bool(form, 'showAvailability'),
    sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, bool(form, `section_${k}`)])) as Record<SectionKey, boolean>,
  });
  audit(user.id, 'appearance.update', accent);
  refreshSite();
  go('/admin/appearance', { notice: 'saved' });
}

export async function saveMenuAction(form: FormData) {
  const user = await requireUser('appearance');
  const loc = locale(form);
  const location = form.get('location') === 'footer' ? 'footer' : 'header';
  const labels = form.getAll('label').map(String);
  const hrefs = form.getAll('href').map(String);
  const tabs = form.getAll('new_tab').map(String);
  const items = labels
    .map((l, i) => ({ label: l.trim().slice(0, 60), href: (hrefs[i] ?? '').trim().slice(0, 300), new_tab: tabs[i] === '1' }))
    .filter((it) => it.label && it.href && isSafeHref(it.href))
    .slice(0, 20);
  replaceMenu(loc, location, items);
  audit(user.id, 'menu.update', `${loc}:${location}`, { count: items.length });
  refreshSite();
  go(`/admin/menus?locale=${loc}&location=${location}`, { notice: 'saved' });
}

export async function saveSettingsAction(form: FormData) {
  const user = await requireUser('settings');
  for (const l of ['fa', 'en'] as const) {
    saveGeneral(l, {
      siteName: str(form, `${l}_siteName`, 100) || 'Portfolio',
      tagline: str(form, `${l}_tagline`, 160),
      description: str(form, `${l}_description`, 320),
      footerNote: str(form, `${l}_footerNote`, 200),
    });
  }
  saveGlobal({
    postsPerPage: Math.min(30, Math.max(1, num(form, 'postsPerPage', 6))),
    commentsEnabled: bool(form, 'commentsEnabled'),
    commentModeration: bool(form, 'commentModeration'),
    analytics: bool(form, 'analytics'),
  });
  audit(user.id, 'settings.update');
  refreshSite();
  go('/admin/settings', { notice: 'saved' });
}
