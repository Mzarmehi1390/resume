import Link from 'next/link';
import { headers } from 'next/headers';
import { dict, href } from '@/lib/i18n';

export default async function NotFound() {
  const path = (await headers()).get('x-pathname') || '/';
  const locale = /^\/en(\/|$)/.test(path) ? 'en' : 'fa';
  const t = dict(locale);
  return (
    <div className="container-site grid min-h-[60vh] place-items-center pt-16">
      <div className="neu-lg max-w-lg p-10 text-center sm:p-14">
        <p className="text-gradient text-8xl font-black">{locale === 'fa' ? '۴۰۴' : '404'}</p>
        <h1 className="mt-6 text-2xl">{t.notFoundTitle}</h1>
        <p className="mt-3 text-muted">{t.notFoundBody}</p>
        <Link href={href(locale, '/')} className="neu-btn-primary mt-8">
          {t.backHome}
        </Link>
      </div>
    </div>
  );
}
