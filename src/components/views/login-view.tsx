import Link from 'next/link';

import { loginAction } from '@/lib/actions/auth';
import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { translator } from '@/lib/i18n';
import type { Locale } from '@/types/content';

interface LoginViewProps {
  readonly locale: Locale;
  readonly error?: string;
}

const fieldClass =
  'w-full rounded-2xl border border-line bg-white/[0.04] px-4 py-3 text-sm text-ink outline-none transition focus:border-[var(--ring)] focus:bg-white/[0.06]';
const labelClass = 'block text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-faint';

/** Sign in. A plain form and a server action, so it works without JavaScript. */
export function LoginView({ locale, error }: LoginViewProps) {
  const t = translator(locale);
  const message =
    error === 'rate'
      ? t('loginRateLimited')
      : error === 'credentials'
        ? t('loginFailed')
        : null;

  return (
    <main id="main" className="flex min-h-screen items-center px-6 py-24">
      <div className="mx-auto w-full max-w-md">
        <Link
          href={locale === 'fa' ? '/' : '/en'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-ink"
        >
          <Icon name="arrow-right" className="h-3.5 w-3.5 rtl:rotate-180" />
          {t('backHome')}
        </Link>

        <GlassCard lens className="mt-6 p-7 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-ink">{t('loginTitle')}</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('loginBody')}</p>

          <form action={loginAction} className="mt-6 flex flex-col gap-4">
            <input type="hidden" name="locale" value={locale} />

            <div>
              <label htmlFor="email" className={labelClass}>
                {t('loginEmail')}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                dir="ltr"
                required
                className={`${fieldClass} mt-2`}
              />
            </div>

            <div>
              <label htmlFor="password" className={labelClass}>
                {t('loginPassword')}
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                dir="ltr"
                className={`${fieldClass} mt-2`}
              />
            </div>

            {message ? (
              <p
                role="alert"
                className="rounded-2xl border border-[rgba(255,150,150,0.35)] bg-[rgba(255,120,120,0.1)] px-4 py-3 text-xs text-ink"
              >
                {message}
              </p>
            ) : null}

            <button
              type="submit"
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.97),rgba(236,244,255,0.82))] px-5 py-3 text-sm font-medium text-[#070810] transition active:scale-[0.973]"
            >
              {t('loginSubmit')}
              <Icon name="arrow-right" className="h-4 w-4 rtl:rotate-180" />
            </button>
          </form>
        </GlassCard>
      </div>
    </main>
  );
}
