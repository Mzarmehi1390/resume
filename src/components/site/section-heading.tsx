import { cn } from '@/lib/utils';

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = 'start',
  action,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  align?: 'start' | 'center';
  action?: React.ReactNode;
}) {
  return (
    <div className={cn('reveal mb-12 flex flex-wrap items-end justify-between gap-6', align === 'center' && 'flex-col items-center text-center')}>
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto')}>
        <span className="eyebrow">
          <span className="h-1.5 w-6 rounded-full bg-accent" aria-hidden />
          {eyebrow}
        </span>
        <h2 className="mt-4 text-3xl sm:text-4xl">{title}</h2>
        {intro && <p className="mt-4 text-base leading-8 text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

export function Section({ id, children, className }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('container-site scroll-mt-28 pt-28', className)}>
      {children}
    </section>
  );
}
