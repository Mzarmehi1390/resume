'use server';
import { requireUser } from '@/lib/auth';
import { audit } from '@/lib/repo/audit';
import {
  deleteExperience, deleteProject, deleteService, deleteSkill, deleteTestimonial, getProject, projectSlugTaken, saveExperience,
  saveProject, saveService, saveSkill, saveTestimonial,
} from '@/lib/repo/portfolio';
import { getProfile, saveGlobal, saveProfile } from '@/lib/repo/settings';
import { sanitizeRich } from '@/lib/sanitize';
import type { SkillGroup } from '@/lib/types';
import { SKILL_GROUPS } from '@/lib/types';
import { slugify } from '@/lib/utils';
import { bool, go, list, locale, num, optId, refreshSite, str } from './_util';

const url = (v: string) => (/^https?:\/\//i.test(v) ? v : '');

export async function saveProjectAction(form: FormData) {
  const user = await requireUser('portfolio');
  const id = optId(form, 'id');
  const loc = locale(form);
  const title = str(form, 'title', 200);
  if (!title) go(id ? `/admin/projects/${id}` : '/admin/projects/new', { error: 'invalid' });
  const slug = slugify(str(form, 'slug', 100) || title);
  if (projectSlugTaken(loc, slug, id ?? 0)) go(id ? `/admin/projects/${id}` : '/admin/projects/new', { error: 'slug' });
  const saved = saveProject(id, {
    locale: loc,
    slug,
    title,
    category: str(form, 'category', 80),
    year: str(form, 'year', 20),
    role: str(form, 'role', 120),
    summary: str(form, 'summary', 600),
    content: sanitizeRich(String(form.get('content') ?? '')),
    stack: list(form, 'stack').slice(0, 20),
    cover_media_id: optId(form, 'cover_media_id'),
    live_url: url(str(form, 'live_url', 300)),
    source_url: url(str(form, 'source_url', 300)),
    featured: bool(form, 'featured') ? 1 : 0,
    status: form.get('status') === 'draft' ? 'draft' : 'published',
    sort: num(form, 'sort'),
  });
  audit(user.id, `project.${id ? 'update' : 'create'}`, `project:${saved}`, { title });
  refreshSite();
  go(`/admin/projects/${saved}`, { notice: id ? 'saved' : 'created' });
}

export async function deleteProjectAction(form: FormData) {
  const user = await requireUser('portfolio');
  const p = getProject(num(form, 'id'));
  if (p) deleteProject(p.id);
  audit(user.id, 'project.delete', `project:${p?.id}`, { title: p?.title });
  refreshSite();
  go('/admin/projects', { notice: 'deleted' });
}

export async function saveExperienceAction(form: FormData) {
  const user = await requireUser('portfolio');
  const id = optId(form, 'id');
  const organization = str(form, 'organization', 160);
  const title = str(form, 'title', 160);
  if (!organization || !title) go('/admin/experience', { error: 'invalid' });
  saveExperience(id, {
    locale: locale(form),
    kind: form.get('kind') === 'education' ? 'education' : 'work',
    organization,
    title,
    period: str(form, 'period', 60),
    location: str(form, 'location', 100),
    description: str(form, 'description', 1500),
    stack: list(form, 'stack').slice(0, 15),
    current: bool(form, 'current') ? 1 : 0,
    sort: num(form, 'sort'),
  });
  audit(user.id, `experience.${id ? 'update' : 'create'}`, organization);
  refreshSite();
  go(`/admin/experience?locale=${locale(form)}`, { notice: id ? 'saved' : 'created' });
}

export async function deleteExperienceAction(form: FormData) {
  const user = await requireUser('portfolio');
  deleteExperience(num(form, 'id'));
  audit(user.id, 'experience.delete', String(num(form, 'id')));
  refreshSite();
  go(`/admin/experience?locale=${locale(form)}`, { notice: 'deleted' });
}

export async function saveSkillAction(form: FormData) {
  const user = await requireUser('portfolio');
  const name = str(form, 'name', 60);
  if (!name) go('/admin/skills', { error: 'invalid' });
  const g = str(form, 'group_key') as SkillGroup;
  saveSkill(optId(form, 'id'), {
    name,
    group_key: SKILL_GROUPS.includes(g) ? g : 'frontend',
    level: Math.min(100, Math.max(0, num(form, 'level', 80))),
    sort: num(form, 'sort'),
  });
  audit(user.id, 'skill.save', name);
  refreshSite();
  go('/admin/skills', { notice: 'saved' });
}

export async function deleteSkillAction(form: FormData) {
  const user = await requireUser('portfolio');
  deleteSkill(num(form, 'id'));
  audit(user.id, 'skill.delete', String(num(form, 'id')));
  refreshSite();
  go('/admin/skills', { notice: 'deleted' });
}

export async function saveServiceAction(form: FormData) {
  const user = await requireUser('portfolio');
  const title = str(form, 'title', 120);
  if (!title) go('/admin/services', { error: 'invalid' });
  saveService(optId(form, 'id'), { locale: locale(form), title, description: str(form, 'description', 500), icon: str(form, 'icon', 30) || 'code', sort: num(form, 'sort') });
  audit(user.id, 'service.save', title);
  refreshSite();
  go(`/admin/services?locale=${locale(form)}`, { notice: 'saved' });
}

export async function deleteServiceAction(form: FormData) {
  const user = await requireUser('portfolio');
  deleteService(num(form, 'id'));
  audit(user.id, 'service.delete', String(num(form, 'id')));
  refreshSite();
  go(`/admin/services?locale=${locale(form)}`, { notice: 'deleted' });
}

export async function saveTestimonialAction(form: FormData) {
  const user = await requireUser('portfolio');
  const quote = str(form, 'quote', 1000);
  const author = str(form, 'author', 100);
  if (!quote || !author) go('/admin/testimonials', { error: 'invalid' });
  saveTestimonial(optId(form, 'id'), { locale: locale(form), quote, author, role: str(form, 'role', 120), published: bool(form, 'published') ? 1 : 0, sort: num(form, 'sort') });
  audit(user.id, 'testimonial.save', author);
  refreshSite();
  go(`/admin/testimonials?locale=${locale(form)}`, { notice: 'saved' });
}

export async function deleteTestimonialAction(form: FormData) {
  const user = await requireUser('portfolio');
  deleteTestimonial(num(form, 'id'));
  audit(user.id, 'testimonial.delete', String(num(form, 'id')));
  refreshSite();
  go(`/admin/testimonials?locale=${locale(form)}`, { notice: 'deleted' });
}

export async function saveProfileAction(form: FormData) {
  const user = await requireUser('portfolio');
  const loc = locale(form);
  const labels = form.getAll('stat_label').map(String);
  const values = form.getAll('stat_value').map(String);
  const stats = values
    .map((v, i) => ({ value: v.trim().slice(0, 12), label: (labels[i] ?? '').trim().slice(0, 60) }))
    .filter((s) => s.value && s.label)
    .slice(0, 6);
  saveProfile(loc, {
    ...getProfile(loc),
    name: str(form, 'name', 100),
    role: str(form, 'role', 120),
    headline: str(form, 'headline', 240),
    bio: str(form, 'bio', 3000),
    location: str(form, 'location', 120),
    availability: str(form, 'availability', 120),
    stats,
  });
  const sl = form.getAll('social_label').map(String);
  const sh = form.getAll('social_href').map(String);
  const si = form.getAll('social_icon').map(String);
  const socials = sh
    .map((h, i) => ({ href: h.trim().slice(0, 300), label: (sl[i] ?? '').trim().slice(0, 40), icon: (si[i] ?? 'link').trim().slice(0, 30) }))
    .filter((s) => s.label && (/^https?:\/\//i.test(s.href) || s.href.startsWith('mailto:')))
    .slice(0, 10);
  saveGlobal({
    avatarId: optId(form, 'avatar_id'),
    resumeMediaId: optId(form, 'resume_media_id'),
    email: str(form, 'email', 160),
    phone: str(form, 'phone', 40),
    socials,
  });
  audit(user.id, 'profile.update', loc);
  refreshSite();
  go(`/admin/profile?locale=${loc}`, { notice: 'saved' });
}
