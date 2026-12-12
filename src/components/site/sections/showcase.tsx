import Link from 'next/link';
import { Quote } from 'lucide-react';
import { Section, SectionHeading } from '../section-heading';
import { Arrow, PostCard, ProjectCard } from '../cards';
import { dict, href } from '@/lib/i18n';
import type { Locale, PostListItem, Project, Testimonial } from '@/lib/types';

export function ProjectsSection({ locale, projects }: { locale: Locale; projects: Project[] }) {
  if (!projects.length) return null;
  const t = dict(locale);
  return (
    <Section id="projects">
      <SectionHeading
        eyebrow={t.projectsEyebrow}
        title={t.projectsTitle}
        action={
          <Link href={href(locale, '/projects')} className="neu-btn reveal">
            {t.allProjects} <Arrow locale={locale} size={16} />
          </Link>
        }
      />
      <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((p) => (
          <ProjectCard key={p.id} project={p} locale={locale} />
        ))}
      </div>
    </Section>
  );
}

export function TestimonialsSection({ locale, items }: { locale: Locale; items: Testimonial[] }) {
  if (!items.length) return null;
  const t = dict(locale);
  return (
    <Section id="testimonials">
      <SectionHeading eyebrow={t.testimonialsEyebrow} title={t.testimonialsTitle} align="center" />
      <div className="grid gap-8 md:grid-cols-2">
        {items.map((q) => (
          <figure key={q.id} className="reveal neu-card relative sm:!p-9">
            <span className="neu-icon absolute -top-5 end-8 h-12 w-12"><Quote size={20} /></span>
            <blockquote className="text-lg font-semibold leading-9">«{q.quote}»</blockquote>
            <figcaption className="mt-6 flex items-center gap-3">
              <span className="neu-inset grid h-11 w-11 place-items-center rounded-full font-black text-accent-ink">{q.author.slice(0, 1)}</span>
              <span>
                <span className="block font-extrabold">{q.author}</span>
                <span className="text-sm text-muted">{q.role}</span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

export function BlogSection({ locale, posts }: { locale: Locale; posts: PostListItem[] }) {
  if (!posts.length) return null;
  const t = dict(locale);
  return (
    <Section id="blog">
      <SectionHeading
        eyebrow={t.blogEyebrow}
        title={t.blogTitle}
        intro={t.blogIntro}
        action={
          <Link href={href(locale, '/blog')} className="neu-btn reveal">
            {t.allPosts} <Arrow locale={locale} size={16} />
          </Link>
        }
      />
      <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} locale={locale} />
        ))}
      </div>
    </Section>
  );
}
