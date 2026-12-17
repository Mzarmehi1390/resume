import Link from 'next/link';
import { Menu, Search, Languages, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/types';

interface Props {
  locale: Locale;
  path: string;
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

/**
 * Server-rendered header. Scroll state, active links, the mobile drawer and the
 * theme switch are handled by the small vanilla script in public/site.js.
 */
export function Header(p: Props) {
  const current = p.path || '/';
  const isActive = (h: string) => {
    if (hashOf(h)) return false;
    return h !== p.homeHref && (current === h || current.startsWith(`${h}/`));
  };
  const initials = p.siteName.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('');

  return (
    <header
      data-site-header
      data-site-name={p.siteName}
      data-menu-label={p.labels.menu}
      data-close-label={p.labels.close}
      data-cta-label={p.labels.cta}
      data-contact-href={p.contactHref}
      data-search-label={p.labels.search}
      data-search-href={p.searchHref}
      className="sticky top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4"
    >
      <div data-site-bar className="site-bar container-site flex h-[4.25rem] items-center gap-3 rounded-[1.5rem]">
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
                  data-nav-link
                  data-nav-href={it.href}
                  data-nav-home={it.href === p.homeHref ? '1' : undefined}
                  className={cn(
                    'site-nav-link block rounded-xl px-3.5 py-2 text-sm font-bold text-muted transition-all hover:text-ink',
                    isActive(it.href) && 'is-active',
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
            href={switchLocale(current, p.locale === 'fa' ? 'en' : 'fa')}
            hrefLang={p.locale === 'fa' ? 'en' : 'fa'}
            className="neu-btn neu-btn-icon text-xs font-black"
            aria-label={p.labels.language}
            title={p.labels.language}
          >
            <Languages size={18} />
          </Link>
          <button
            type="button"
            data-theme-toggle
            data-label-light={p.labels.light}
            data-label-dark={p.labels.dark}
            className="neu-btn neu-btn-icon"
            aria-label={p.labels.dark}
            title={p.labels.dark}
          >
            <Moon size={18} className="theme-icon-moon" />
            <Sun size={18} className="theme-icon-sun" />
          </button>
          <Link href={p.contactHref} className="neu-btn-primary hidden md:inline-flex">
            {p.labels.cta}
          </Link>
          <button
            type="button"
            data-menu-open
            className="neu-btn neu-btn-icon lg:hidden"
            aria-label={p.labels.menu}
            aria-expanded="false"
            aria-controls="mobile-nav"
          >
            <Menu size={19} />
          </button>
        </div>
      </div>
    </header>
  );
}
