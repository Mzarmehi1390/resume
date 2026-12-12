import type { Metadata } from 'next';
import '../globals.css';
import { inter, vazirmatn } from '@/lib/fonts';
import { ThemeScript } from '@/components/ui/theme-script';
import { getGlobal } from '@/lib/repo/settings';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { default: 'پیشخوان مدیریت', template: '%s · پیشخوان' }, robots: { index: false, follow: false }, icons: { icon: '/icon.svg' } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  const g = getGlobal();
  return (
    <html
      lang="fa"
      dir="rtl"
      data-accent={g.accent}
      suppressHydrationWarning
      className={`${inter.variable} ${vazirmatn.variable}`}
      style={{ ['--font-sans' as string]: 'var(--font-vazir), var(--font-inter)' }}
    >
      <head>
        <ThemeScript fallback={g.defaultTheme} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
