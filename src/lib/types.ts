export type Locale = 'fa' | 'en';
export const LOCALES: readonly Locale[] = ['fa', 'en'];

export type Role = 'admin' | 'editor' | 'author';
export type PostType = 'post' | 'page';
export type PostStatus = 'draft' | 'pending' | 'published' | 'trash';
export type CommentStatus = 'pending' | 'approved' | 'spam' | 'trash';
export type MessageStatus = 'new' | 'read' | 'archived';
export type SkillGroup = 'frontend' | 'backend' | 'mobile' | 'tools' | 'design';
export const SKILL_GROUPS: readonly SkillGroup[] = ['frontend', 'backend', 'mobile', 'tools', 'design'];

export type AccentName = 'indigo' | 'teal' | 'rose' | 'amber' | 'violet' | 'sky';
export const ACCENTS: readonly AccentName[] = ['indigo', 'violet', 'sky', 'teal', 'rose', 'amber'];

export type SectionKey =
  | 'about'
  | 'services'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'testimonials'
  | 'blog'
  | 'contact';
export const SECTION_KEYS: readonly SectionKey[] = [
  'about',
  'services',
  'skills',
  'experience',
  'projects',
  'testimonials',
  'blog',
  'contact',
];

export interface SocialLink {
  label: string;
  href: string;
  icon: string;
}

export interface Stat {
  value: string;
  label: string;
}

export interface GeneralSettings {
  siteName: string;
  tagline: string;
  description: string;
  footerNote: string;
}

export interface ProfileSettings {
  name: string;
  role: string;
  headline: string;
  bio: string;
  location: string;
  availability: string;
  stats: Stat[];
}

export interface GlobalSettings {
  accent: AccentName;
  defaultTheme: 'light' | 'dark' | 'system';
  postsPerPage: number;
  commentsEnabled: boolean;
  commentModeration: boolean;
  showAvailability: boolean;
  email: string;
  phone: string;
  socials: SocialLink[];
  avatarId: number | null;
  resumeMediaId: number | null;
  sections: Record<SectionKey, boolean>;
  analytics: boolean;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  bio: string;
  avatar_id: number | null;
  created_at: string;
  last_login_at: string | null;
}

export interface Media {
  id: number;
  filename: string;
  original_name: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  alt: string;
  title: string;
  uploaded_by: number | null;
  created_at: string;
}

export interface Post {
  id: number;
  type: PostType;
  locale: Locale;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  content_text: string;
  status: PostStatus;
  author_id: number | null;
  featured_media_id: number | null;
  template: string;
  menu_order: number;
  comments_open: number;
  pinned: number;
  meta_title: string;
  meta_description: string;
  views: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostListItem extends Post {
  author_name: string | null;
  featured_filename: string | null;
  featured_alt: string | null;
  featured_width?: number | null;
  featured_height?: number | null;
  comment_count: number;
}

export interface Term {
  id: number;
  taxonomy: 'category' | 'tag';
  locale: Locale;
  name: string;
  slug: string;
  description: string;
  count?: number;
  last_updated?: string | null;
}

export interface Revision {
  id: number;
  post_id: number;
  title: string;
  excerpt: string;
  content: string;
  author_id: number | null;
  author_name?: string | null;
  created_at: string;
}

export interface Comment {
  id: number;
  post_id: number;
  parent_id: number | null;
  user_id: number | null;
  author_name: string;
  author_email: string;
  content: string;
  status: CommentStatus;
  created_at: string;
  post_title?: string;
  post_slug?: string;
  post_locale?: Locale;
}

export interface Project {
  id: number;
  locale: Locale;
  slug: string;
  title: string;
  category: string;
  year: string;
  role: string;
  summary: string;
  content: string;
  stack: string[];
  cover_media_id: number | null;
  cover_filename?: string | null;
  cover_width?: number | null;
  cover_height?: number | null;
  live_url: string;
  source_url: string;
  featured: number;
  status: 'draft' | 'published';
  sort: number;
  created_at: string;
  updated_at: string;
}

export interface Experience {
  id: number;
  locale: Locale;
  kind: 'work' | 'education';
  organization: string;
  title: string;
  period: string;
  location: string;
  description: string;
  stack: string[];
  current: number;
  sort: number;
}

export interface Skill {
  id: number;
  name: string;
  group_key: SkillGroup;
  level: number;
  sort: number;
}

export interface Service {
  id: number;
  locale: Locale;
  title: string;
  description: string;
  icon: string;
  sort: number;
}

export interface Testimonial {
  id: number;
  locale: Locale;
  quote: string;
  author: string;
  role: string;
  published: number;
  sort: number;
}

export interface MenuItem {
  id: number;
  locale: Locale;
  location: 'header' | 'footer';
  label: string;
  href: string;
  new_tab: number;
  sort: number;
}

export interface Message {
  id: number;
  name: string;
  email: string;
  subject: string;
  body: string;
  status: MessageStatus;
  starred: number;
  locale: Locale;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  target: string;
  meta: string;
  created_at: string;
}
