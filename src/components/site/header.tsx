'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Menu, X, Search, Languages } from 'lucide-react';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/types';

interface Props {
  locale: Locale;
  siteName: string;
  role: string;
  avatarUrl: string | null;
  items: { label: string; href: string; newTab: boolean }[];
  labels: { menu: string; close: string; language: string; light: string; dark: string; cta: string; search: string };
  homeHref: string;
  searchHref: string;
  contactHref: string;
}

function switchLocale(path: string, to: Locale) {
  const bare = path.replace(/^\/en(?=\/|$)/, '') || '/';
  return to === 'en' ? (bare === '/' ? '/en' : `/en${bare}`) : bare;
}

const hashOf = (h: string) => {
  const i = h.indexOf('#');
  return i >= 0 ? h.slice(i) : '';
};
const baseOf = (h: string) => {
  const i = h.indexOf('#');
  return i >= 0 ? h.slice(0, i) : h;
};
const readHash = () => {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return window.location.hash.slice(1);
  }
};

export function Header(p: Props) {
  const path = usePathname();
  const current = path || '/';
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [section, setSection] = useState('');
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  // Section links that point at the page we are on: highlight the visible section,
  // and highlight immediately when one of them is clicked.
  const hashIds = useMemo(
    () =>
      p.items
        .filter((it) => it.href.includes('#') && (baseOf(it.href) === '' || baseOf(it.href) === current))
        .map((it) => it.href.slice(it.href.indexOf('#') + 1))
        .filter(Boolean),
    [p.items, current],
  );
  useEffect(() => {
    if (!hashIds.length) {
      setSection('');
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const compute = () => {
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let on = '';
      for (const id of hashIds) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) on = id;
      }
      if (atBottom) on = hashIds[hashIds.length - 1] ?? on;
      setSection(on);
    };
    const onScroll = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(compute, 140);
    };
    const onHash = () => {
      const h = readHash();
      if (hashIds.includes(h)) setSection(h);
      onScroll();
    };
    onHash();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('hashchange', onHash);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('hashchange', onHash);
    };
  }, [hashIds]);

  const isActive = (h: string) => {
    const hash = hashOf(h);
    if (hash) return (baseOf(h) === '' || baseOf(h) === current) && section === hash.slice(1);
    return h !== p.homeHref && (current === h || current.startsWith(`${h}/`));
  };
  const pick = (h: string) => {
    const hash = hashOf(h);
    if (hash && (baseOf(h) === '' || baseOf(h) === current)) setSection(hash.slice(1));
  };
  const initials = p.siteName.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('');

  return (
    <header data-site-header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <div
        className={cn(
          'container-site flex h-[4.25rem] items-center gap-3 rounded-[1.5rem] transition-all duration-500',
          scrolled ? 'neu !px-3 sm:!px-4' : 'bg-transparent',
        )}
      >
        <Link href={p.homeHref} className="group flex min-w-0 items-center gap-3" title={p.siteName}>
          <span className="sr-only sm:hidden">{p.siteName}</span>
          <span className="neu-icon h-11 w-11 overflow-hidden rounded-2xl text-sm font-black" aria-hidden>
            {p.avatarUrl ? <img src={p.avatarUrl} alt="" width={44} height={44} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : initials}
          </span>
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="truncate text-[15px] font-extrabold">{p.siteName}</span>
            <span className="truncate text-xs text-muted">{p.role}</span>
          </span>
        </Link>

        <nav className="ms-auto hidden lg:block" aria-label="Main">
          <ul className="flex items-center gap-1 rounded-2xl p-1.5 neu-inset">
            {p.items.map((it) => (
              <li key={it.href + it.label}>
                <Link
                  href={it.href}
                  target={it.newTab ? '_blank' : undefined}
                  aria-current={isActive(it.href) ? 'page' : undefined}
                  onClick={() => pick(it.href)}
                  className={cn(
                    'block rounded-xl px-3.5 py-2 text-sm font-bold text-muted transition-all hover:text-ink',
                    isActive(it.href) && 'neu-sm text-accent-ink',
                  )}
                >
                  {it.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ms-auto flex items-center gap-2.5 lg:ms-3">
          <Link href={p.searchHref} className="neu-btn neu-btn-icon hidden sm:inline-flex" aria-label={p.labels.search} title={p.labels.search}>
            <Search size={18} />
          </Link>
          <Link
            href={switchLocale(path, p.locale === 'fa' ? 'en' : 'fa')}
            hrefLang={p.locale === 'fa' ? 'en' : 'fa'}
            className="neu-btn neu-btn-icon text-xs font-black"
            aria-label={p.labels.language}
            title={p.labels.language}
          >
            <Languages size={18} />
          </Link>
          <ThemeToggle labels={{ light: p.labels.light, dark: p.labels.dark }} />
          <Link href={p.contactHref} className="neu-btn-primary hidden md:inline-flex">
            {p.labels.cta}
          </Link>
          <button
            type="button"
            className="neu-btn neu-btn-icon lg:hidden"
            onClick={() => setOpen(true)}
            aria-label={p.labels.menu}
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            <Menu size={19} />
          </button>
        </div>
      </div>

      {/* mobile drawer */}
      <div
        className={cn('fixed inset-0 z-50 lg:hidden', open ? 'pointer-events-auto' : 'pointer-events-none')}
        aria-hidden={!open}
        inert={!open}
      >
        <div
          className={cn('absolute inset-0 bg-canvas/60 backdrop-blur-sm transition-opacity', open ? 'opacity-100' : 'opacity-0')}
          onClick={() => setOpen(false)}
        />
        <div
          id="mobile-nav"
          role="dialog"
          aria-modal="true"
          className={cn(
            'neu-lg absolute inset-x-3 top-3 p-5 transition-all duration-500',
            open ? 'translate-y-0 opacity-100' : '-translate-y-6 opacity-0',
          )}
        >
          <div className="mb-4 flex items-center justify-between">
            <span className="font-extrabold">{p.siteName}</span>
            <button type="button" className="neu-btn neu-btn-icon" onClick={() => setOpen(false)} aria-label={p.labels.close}>
              <X size={19} />
            </button>
          </div>
          <ul className="grid gap-2.5">
            {[...p.items, { label: p.labels.search, href: p.searchHref, newTab: false }].map((it) => (
              <li key={it.href + it.label}>
                <Link
                  href={it.href}
                  onClick={() => {
                    pick(it.href);
                    setOpen(false);
                  }}
                  className={cn('neu-btn w-full justify-start', isActive(it.href) && 'is-active')}
                >
                  {it.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link href={p.contactHref} onClick={() => setOpen(false)} className="neu-btn-primary mt-4 w-full">
            {p.labels.cta}
          </Link>
        </div>
      </div>
    </header>
  );
}
