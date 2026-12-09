import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  readonly eyebrow: string;
  readonly title: ReactNode;
  readonly description?: string;
  readonly align?: 'left' | 'center';
  readonly className?: string;
  /** Applied to the h2 so the parent section can label itself with it. */
  readonly titleId?: string;
}

/** Consistent section rhythm: eyebrow, display title, supporting paragraph. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
  titleId,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-5',
        align === 'center' && 'items-center text-center',
        className,
      )}
    >
      <p className="eyebrow" data-reveal>
        <span aria-hidden className="h-px w-6 bg-[var(--line-strong)]" />
        {eyebrow}
      </p>
      <h2
        id={titleId}
        className="max-w-3xl text-balance text-3xl font-semibold leading-[1.1] tracking-tightest text-ink sm:text-4xl md:text-[2.75rem]"
        data-reveal
      >
        {title}
      </h2>
      {description ? (
        <p
          className={cn('max-w-2xl text-base leading-relaxed text-muted', align === 'center' && 'mx-auto')}
          data-reveal
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
