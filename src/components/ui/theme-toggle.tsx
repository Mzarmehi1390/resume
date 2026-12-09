'use client';

import { Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

type Theme = 'dark' | 'light';

/**
 * Dark is the default; the choice is stored on <html> by an inline script in the
 * document head, so there is no flash of the wrong theme.
 */
export function ThemeToggle({
  lightLabel,
  darkLabel,
  className,
}: {
  readonly lightLabel: string;
  readonly darkLabel: string;
  readonly className?: string;
}) {
  const [theme, setTheme] = useState<Theme>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    setMounted(true);
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* private mode — the choice simply does not persist */
    }
    setTheme(next);
  }, [theme]);

  const label = theme === 'dark' ? lightLabel : darkLabel;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={theme === 'light'}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white/[0.04] text-muted transition duration-300 hover:border-[var(--line-strong)] hover:text-ink',
        className,
      )}
    >
      {mounted && theme === 'light' ? (
        <Moon aria-hidden className="h-4 w-4" strokeWidth={1.75} />
      ) : (
        <Sun aria-hidden className="h-4 w-4" strokeWidth={1.75} />
      )}
    </button>
  );
}
