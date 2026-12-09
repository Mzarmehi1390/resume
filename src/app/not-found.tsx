import type { Metadata } from 'next';

import { ButtonLink } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <section className="flex min-h-[80vh] items-center px-6 py-32">
      <div className="mx-auto w-full max-w-xl text-center">
        <p className="eyebrow justify-center">Error 404</p>
        <h1 className="mt-5 text-4xl font-semibold tracking-tightest text-ink sm:text-5xl">
          This page <span className="text-gradient">never shipped.</span>
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          The link is broken or the page moved. The good work is still one click away.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/" variant="primary" size="lg">
            Back to the portfolio
            <Icon name="arrow-right" className="h-4 w-4" />
          </ButtonLink>
          <ButtonLink href="/#contact" variant="ghost" size="lg">
            Get in touch
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
