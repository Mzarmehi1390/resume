import { GlassCard } from '@/components/ui/glass-card';
import { Icon } from '@/components/ui/icon';
import { Section } from '@/components/ui/section';
import { SectionHeading } from '@/components/ui/section-heading';
import type { Translate } from '@/lib/i18n';
import type { Testimonial } from '@/types/content';

interface TestimonialsProps {
  readonly testimonials: readonly Testimonial[];
  readonly t: Translate;
}

/** Testimonials: short, attributed, and not buried in a carousel nobody sees. */
export function Testimonials({ testimonials, t }: TestimonialsProps) {
  if (testimonials.length === 0) return null;

  return (
    <Section id="testimonials" labelledBy="testimonials-heading">
      <SectionHeading
        titleId="testimonials-heading"
        eyebrow={t('testimonialsLabel')}
        title={t('testimonialsTitle')}
      />

      <ul className="mt-12 grid gap-4 md:grid-cols-3">
        {testimonials.map((testimonial, index) => (
          <li key={testimonial.author} data-reveal className={`reveal-${Math.min(index + 1, 3)}`}>
            <GlassCard interactive className="flex h-full flex-col p-6 sm:p-7">
              <Icon name="quote" className="h-5 w-5 text-[var(--accent)] opacity-70" />
              <blockquote className="mt-4 flex-1 text-[0.9375rem] leading-relaxed text-muted">
                {testimonial.quote}
              </blockquote>
              <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
                <span
                  aria-hidden
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--glass-border)] bg-[rgba(138,212,255,0.18)] text-[0.6875rem] font-semibold text-ink"
                >
                  {testimonial.author.slice(0, 2)}
                </span>
                <div>
                  <p className="text-sm font-medium text-ink">{testimonial.author}</p>
                  <p className="text-xs text-faint">{testimonial.role}</p>
                </div>
              </div>
            </GlassCard>
          </li>
        ))}
      </ul>
    </Section>
  );
}
