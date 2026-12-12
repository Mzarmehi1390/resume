'use client';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export function ThemeToggle({ labels, className }: { labels: { light: string; dark: string }; className?: string }) {
  const [theme, setTheme] = useState<'light' | 'dark' | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    // Error/not-found renders can swap the document after the head script ran; re-apply the stored theme.
    if (!root.dataset.theme) {
      let t: string = 'light';
      try {
        t = localStorage.getItem('theme') || root.dataset.defaultTheme || 'light';
      } catch {}
      if (t === 'system') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.dataset.theme = t;
    }
    setTheme((root.dataset.theme as 'light' | 'dark') || 'light');
  }, []);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {}
    setTheme(next);
  };
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggle}
      className={cn('neu-btn neu-btn-icon', className)}
      aria-label={isDark ? labels.light : labels.dark}
      title={isDark ? labels.light : labels.dark}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
