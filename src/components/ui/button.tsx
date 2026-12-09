import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/utils';

type Variant = 'primary' | 'glass' | 'ghost';
type Size = 'md' | 'lg';

const base =
  'group relative inline-flex select-none items-center justify-center gap-2 rounded-full font-medium tracking-tight transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out active:scale-[0.973] active:duration-100 disabled:pointer-events-none disabled:opacity-60';

const variants: Record<Variant, string> = {
  primary:
    'border border-white/45 bg-[linear-gradient(180deg,rgba(255,255,255,0.97),rgba(236,244,255,0.82))] text-[#070810] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),inset_0_-1px_0_0_rgba(120,160,220,0.25),0_12px_40px_-16px_rgba(120,200,255,0.65)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,1),0_18px_50px_-18px_rgba(120,200,255,0.85)]',
  glass: 'glass glass-press text-ink hover:-translate-y-0.5 hover:text-ink',
  ghost:
    'border border-transparent bg-transparent text-muted hover:border-line hover:bg-white/[0.04] hover:text-ink',
};

const sizes: Record<Size, string> = {
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3.5 text-[0.9375rem]',
};

interface CommonProps {
  readonly variant?: Variant;
  readonly size?: Size;
  readonly className?: string;
  readonly children: ReactNode;
}

type ButtonAsLinkProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'children'>;

type ButtonAsButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'children'>;

const buttonClasses = (variant: Variant = 'glass', size: Size = 'md', className?: string) =>
  cn(base, variants[variant], sizes[size], className);

/** Anchor styled as a button — used for internal jumps and outbound links. */
export function ButtonLink({ variant, size, className, children, ...props }: ButtonAsLinkProps) {
  return (
    <a className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </a>
  );
}

/** Real button element — used for actions such as printing or submitting. */
export function Button({ variant, size, className, children, ...props }: ButtonAsButtonProps) {
  return (
    <button className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </button>
  );
}
