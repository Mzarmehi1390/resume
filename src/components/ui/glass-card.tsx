import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface GlassCardProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly interactive?: boolean;
  /** Enables the diagonal specular sweep on hover. */
  readonly sheen?: boolean;
  /**
   * Enables the bevel — the ring of re-filtered backdrop that bends what is
   * behind the rim. It costs a second backdrop pass, so reserve it for the few
   * surfaces large enough that the bend reads (header, hero, dialog, contact).
   */
  readonly lens?: boolean;
  /** Opts into the scroll reveal; the number is the stagger step (1–6). */
  readonly reveal?: number;
  readonly as?: 'div' | 'li' | 'article';
}

/**
 * The single glass surface primitive. Everything on the page that looks like
 * glass goes through here, so the material can be re-tuned in one place.
 *
 * Children are rendered directly — no wrapper element — so callers keep full
 * control of the box model (flex, grid, height) on the glass surface itself.
 */
export function GlassCard({
  children,
  className,
  interactive = false,
  sheen = false,
  lens = false,
  reveal,
  as: Tag = 'div',
}: GlassCardProps) {
  return (
    <Tag
      data-reveal={reveal !== undefined ? '' : undefined}
      className={cn(
        'glass relative overflow-hidden rounded-3xl',
        interactive && 'glass-hover',
        sheen && 'sheen',
        lens && 'glass-lens',
        reveal !== undefined && `reveal-${Math.min(6, Math.max(1, reveal))}`,
        className,
      )}
    >
      {children}
    </Tag>
  );
}
