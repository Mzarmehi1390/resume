import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface SectionProps {
  readonly id: string;
  readonly children: ReactNode;
  readonly className?: string;
  /** id of the heading element that labels this landmark. */
  readonly labelledBy: string;
  readonly as?: 'section' | 'footer';
}

/**
 * Semantic section landmark with a consistent container and vertical rhythm.
 * `scroll-mt` keeps the sticky header from covering the heading target.
 */
export function Section({ id, children, className, labelledBy, as: Tag = 'section' }: SectionProps) {
  return (
    <Tag
      id={id}
      aria-labelledby={labelledBy}
      className={cn('relative scroll-mt-28 px-6 py-20 sm:py-24 md:py-32', className)}
    >
      <div className="mx-auto w-full max-w-content">{children}</div>
    </Tag>
  );
}

interface BadgeProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/** Small technology / tag pill. */
export function Badge({ children, className }: BadgeProps) {
  return <span className={cn('chip', className)}>{children}</span>;
}
