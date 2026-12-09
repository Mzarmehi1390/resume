'use client';

import { ArrowUpRight, Globe, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ThemeToggle } from '@/components/ui/theme-toggle';
import { cn } from '@/lib/utils';

export interface HeaderLink {
  readonly label: string;
  readonly href: string;
}

interface HeaderProps {
  readonly navigation: readonly HeaderLink[];
  readonly brand: string;
  readonly initials: string;
  readonly contactHref: string;
  readonly contactLabel: string;
  readonly languageHref: string;
  readonly languageLabel: string;
  readonly menuLabel: string;
  readonly closeLabel: string;
  readonly themeLabels: { readonly light: string; readonly dark: string };
}

function sectionId(href: string): string | null {
  const index = href.indexOf('#');
  return index === -1 ? null : href.slice(index + 1);
}

/**
 * Sticky glass header: condenses after a few pixels of scroll, marks the section
 * in view, and becomes a glass sheet on small screens.
 */
export function Header({
  navigation,
  brand,
  initials,
  contactHref,
  contactLabel,
  languageHref,
  languageLabel,
  menuLabel,
  closeLabel,
  themeLabels,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState<string>('');
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 12);
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const sections = navigation
      .map((link) => sectionId(link.href))
      .filter((id): id is string => Boolean(id))
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: [0, 0.2, 0.6] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [navigation]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={cn(
          'relative mx-auto flex w-full max-w-content items-center justify-between gap-2 rounded-full border px-2.5 py-2 transition-all duration-500 sm:px-4',
          scrolled
            ? 'glass glass-lens border-[var(--glass-border)]'
            : 'border-transparent bg-transparent',
        )}
      >
        <Link href="/" className="flex items-center gap-2.5 rounded-full py-0.5 pe-2 ps-1" aria-label={brand}>
          <span className="grid h-8 w-8 place-items-center rounded-full border border-[var(--glass-border)] bg-[linear-gradient(140deg,rgba(138,212,255,0.32),rgba(182,168,255,0.24))] text-[0.6875rem] font-semibold text-ink">
            {initials}
          </span>
          <span className="hidden text-sm font-medium tracking-tight text-ink sm:block">{brand}</span>
        </Link>

        <nav aria-label={brand} className="hidden md:block">
          <ul className="flex items-center gap-1">
            {navigation.slice(0, 6).map((link) => {
              const id = sectionId(link.href);
              const isActive = id !== null && active === id;
              return (
                <li key={`${link.label}-${link.href}`}>
                  <Link
                    href={link.href}
                    aria-current={isActive ? 'true' : undefined}
                    className={cn(
                      'relative inline-flex items-center rounded-full px-3 py-1.5 text-[0.8125rem] font-medium transition-colors duration-300',
                      isActive ? 'text-ink' : 'text-muted hover:text-ink',
                    )}
                  >
                    {isActive ? (
                      <span
                        aria-hidden
                        className="absolute inset-0 rounded-full border border-[var(--glass-border)] bg-white/[0.06]"
                      />
                    ) : null}
                    <span className="relative">{link.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href={languageHref}
            aria-label={languageLabel}
            title={languageLabel}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-3 text-xs font-medium text-muted transition duration-300 hover:border-[var(--line-strong)] hover:text-ink"
          >
            <Globe aria-hidden className="h-3.5 w-3.5" />
            {languageLabel}
          </Link>

          <ThemeToggle lightLabel={themeLabels.light} darkLabel={themeLabels.dark} />

          <Link
            href={contactHref}
            className="ms-1 hidden items-center gap-1.5 rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(236,244,255,0.8))] px-4 py-2 text-[0.8125rem] font-medium text-[#070810] transition hover:-translate-y-px sm:inline-flex"
          >
            {contactLabel}
            <ArrowUpRight aria-hidden className="h-3.5 w-3.5 rtl:-scale-x-100" strokeWidth={2} />
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? closeLabel : menuLabel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white/[0.04] text-ink transition hover:border-[var(--line-strong)] md:hidden"
          >
            {menuOpen ? <X aria-hidden className="h-4 w-4" /> : <Menu aria-hidden className="h-4 w-4" />}
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-6 -bottom-px h-px overflow-hidden rounded-full">
          <div
            ref={progressRef}
            className="h-px w-full origin-left scale-x-0 bg-[linear-gradient(90deg,transparent,var(--accent),var(--accent-soft),transparent)]"
          />
        </div>
      </div>

      <div id="mobile-menu" hidden={!menuOpen} className="mx-auto mt-2 w-full max-w-content md:hidden">
        <nav aria-label={brand} className="glass glass-lens rounded-3xl p-2">
          <ul className="flex flex-col">
            {navigation.map((link) => (
              <li key={`${link.label}-${link.href}`}>
                <Link
                  href={link.href}
                  onClick={closeMenu}
                  className="flex items-center justify-between rounded-2xl px-4 py-3 text-[0.9375rem] font-medium text-muted transition-colors hover:bg-white/[0.04] hover:text-ink"
                >
                  {link.label}
                  <ArrowUpRight aria-hidden className="h-4 w-4 opacity-50 rtl:-scale-x-100" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
