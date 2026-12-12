import 'server-only';
import { db, json } from '@/db';
import type { GeneralSettings, GlobalSettings, Locale, ProfileSettings, SectionKey } from '../types';
import { SECTION_KEYS } from '../types';

const defaults: { global: GlobalSettings; general: GeneralSettings; profile: ProfileSettings } = {
  global: {
    accent: 'indigo',
    defaultTheme: 'light',
    postsPerPage: 6,
    commentsEnabled: true,
    commentModeration: true,
    showAvailability: true,
    email: '',
    phone: '',
    socials: [],
    avatarId: null,
    resumeMediaId: null,
    sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, true])) as Record<SectionKey, boolean>,
    analytics: true,
  },
  general: { siteName: 'Portfolio', tagline: '', description: '', footerNote: '' },
  profile: { name: '', role: '', headline: '', bio: '', location: '', availability: '', stats: [] },
};

function read<T extends object>(key: string, locale: string, fallback: T): T {
  const row = db().prepare('SELECT value FROM settings WHERE key = ? AND locale = ?').get(key, locale) as
    | { value: string }
    | undefined;
  return { ...fallback, ...json<Partial<T>>(row?.value, {}) };
}

function write(key: string, locale: string, value: object) {
  db()
    .prepare(
      `INSERT INTO settings (key, locale, value) VALUES (?, ?, ?)
       ON CONFLICT(key, locale) DO UPDATE SET value = excluded.value`,
    )
    .run(key, locale, JSON.stringify(value));
}

export const getGlobal = () => {
  const g = read('global', '', defaults.global);
  return { ...g, sections: { ...defaults.global.sections, ...g.sections } };
};
export const getGeneral = (locale: Locale) => read('general', locale, defaults.general);
export const getProfile = (locale: Locale) => read('profile', locale, defaults.profile);

export const saveGlobal = (patch: Partial<GlobalSettings>) => write('global', '', { ...getGlobal(), ...patch });
export const saveGeneral = (locale: Locale, v: GeneralSettings) => write('general', locale, v);
export const saveProfile = (locale: Locale, v: ProfileSettings) => write('profile', locale, v);
