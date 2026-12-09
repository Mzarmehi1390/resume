/**
 * The content model.
 *
 * It is the shape of `data/profile.json` and `data/site.json`, written by the
 * CMS and read by the site. Both files carry the Persian content as canonical
 * and an `i18n.en` overlay, exactly as the original platform stored them, so an
 * existing installation keeps its content after the migration.
 */

export type Locale = 'fa' | 'en';

export interface Stat {
  readonly value: string;
  readonly label: string;
}

export interface Link {
  readonly label: string;
  readonly href: string;
  readonly icon?: string;
}

export interface ProjectLink extends Link {}

export interface ContentProject {
  readonly slug: string;
  readonly title: string;
  readonly type: string;
  readonly description: string;
  readonly tag: string;
  readonly accent: string;
  readonly stack: readonly string[];
  readonly highlights: readonly string[];
  readonly links: {
    readonly live?: string;
    readonly source?: string;
  };
}

export interface ContentExperience {
  readonly period: string;
  readonly company: string;
  readonly role: string;
  readonly description: string;
  readonly achievements: readonly string[];
  readonly stack: readonly string[];
  readonly current?: boolean;
}

export interface ProfileContent {
  readonly name: string;
  readonly role: string;
  readonly location: string;
  readonly availability: string;
  readonly headline: string;
  readonly bio: string;
  readonly stats: readonly Stat[];
  readonly skills: readonly string[];
  readonly projects: readonly ContentProject[];
  readonly experience: readonly ContentExperience[];
  readonly socials: readonly Link[];
}

export interface Post {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly content: string;
  readonly date: string;
  readonly readTime: string;
}

export interface Testimonial {
  readonly quote: string;
  readonly author: string;
  readonly role: string;
}

export interface SiteSettings {
  readonly siteName: string;
  readonly tagline: string;
  readonly description: string;
  readonly accent: string;
  readonly defaultTheme: string;
  readonly showAvailability: boolean;
}

export interface SiteContent {
  readonly settings: SiteSettings;
  readonly navigation: readonly Link[];
  readonly services: readonly string[];
  readonly posts: readonly Post[];
  readonly testimonials: readonly Testimonial[];
}

/** The raw file shape: canonical content plus locale overlays. */
export interface Localized<T> {
  readonly i18n?: Partial<Record<Locale, Partial<T>>>;
}

export type ProfileFile = ProfileContent & Localized<ProfileContent>;
export type SiteFile = SiteContent & { i18n?: { en?: Partial<SiteContent> } };

/** A mutable copy as the CMS sees it: both locales in one document. */
export interface ContentSnapshot {
  readonly profile: ProfileFile;
  readonly site: SiteFile;
  readonly revision: number;
  readonly updatedAt: string;
  readonly updatedBy: string;
}

export interface MessageStatus {
  readonly NEW: 'new';
  readonly READ: 'read';
  readonly ARCHIVED: 'archived';
}

export type MessageState = 'new' | 'read' | 'archived';

export interface ContactMessage {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
  readonly status: MessageState;
  readonly createdAt: string;
  readonly locale: Locale;
  readonly ipHash: string;
}

export interface SessionUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: Role;
}

export type Role = 'admin' | 'editor' | 'member';

export type Capability = 'content:read' | 'content:write' | 'messages:read' | 'messages:write' | 'users:manage';

/** Role → capability matrix, the same one the original platform enforced. */
export const roleCapabilities: Record<Role, readonly Capability[]> = {
  admin: ['content:read', 'content:write', 'messages:read', 'messages:write', 'users:manage'],
  editor: ['content:read', 'content:write', 'messages:read'],
  member: ['content:read'],
};

export function can(role: Role, capability: Capability): boolean {
  return roleCapabilities[role].includes(capability);
}
