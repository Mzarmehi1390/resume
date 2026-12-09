'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { Locale } from '@/types/content';
import { contactSchema, type ContactInput, type ContactResponse } from '@/lib/validations/contact';
import { cn } from '@/lib/utils';

export interface ContactLabels {
  readonly name: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
  readonly submit: string;
  readonly sending: string;
  readonly success: string;
  readonly error: string;
  readonly namePlaceholder: string;
  readonly emailPlaceholder: string;
  readonly subjectPlaceholder: string;
  readonly messagePlaceholder: string;
  readonly intro: string;
}

interface ContactFormProps {
  readonly locale: Locale;
  readonly labels: ContactLabels;
}

const fieldClass =
  'w-full rounded-2xl border border-line bg-white/[0.04] px-4 py-3 text-sm text-ink outline-none transition duration-300 placeholder:text-faint focus:border-[var(--ring)] focus:bg-white/[0.06]';
const labelClass = 'block text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-faint';
const errorClass = 'mt-1.5 text-xs text-[#ffb3b3]';

/**
 * Contact form. The same Zod schema validates here and in the API route, and the
 * route is the only place that decides whether a message is stored.
 */
export function ContactForm({ locale, labels }: ContactFormProps) {
  const [status, setStatus] = useState<{ state: 'idle' | 'success' | 'error'; message: string }>({
    state: 'idle',
    message: '',
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', subject: '', message: '', company: '', locale },
    mode: 'onTouched',
  });

  const onSubmit = handleSubmit(async (values) => {
    setStatus({ state: 'idle', message: '' });

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, locale }),
      });

      const payload = (await response.json()) as ContactResponse;

      if (!response.ok || !payload.ok) {
        setStatus({ state: 'error', message: labels.error });
        return;
      }

      reset({ name: '', email: '', subject: '', message: '', company: '', locale });
      setStatus({ state: 'success', message: labels.success });
    } catch {
      setStatus({ state: 'error', message: labels.error });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={labelClass}>
            {labels.name}
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            placeholder={labels.namePlaceholder}
            aria-invalid={errors.name ? 'true' : undefined}
            aria-describedby={errors.name ? 'name-error' : undefined}
            className={cn(fieldClass, 'mt-2')}
            {...register('name')}
          />
          {errors.name ? (
            <p id="name-error" className={errorClass}>
              {labels.error}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="email" className={labelClass}>
            {labels.email}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            dir="ltr"
            placeholder={labels.emailPlaceholder}
            aria-invalid={errors.email ? 'true' : undefined}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={cn(fieldClass, 'mt-2')}
            {...register('email')}
          />
          {errors.email ? (
            <p id="email-error" className={errorClass}>
              {labels.error}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label htmlFor="subject" className={labelClass}>
          {labels.subject}
        </label>
        <input
          id="subject"
          type="text"
          placeholder={labels.subjectPlaceholder}
          className={cn(fieldClass, 'mt-2')}
          {...register('subject')}
        />
      </div>

      <div>
        <label htmlFor="message" className={labelClass}>
          {labels.message}
        </label>
        <textarea
          id="message"
          rows={5}
          placeholder={labels.messagePlaceholder}
          aria-invalid={errors.message ? 'true' : undefined}
          aria-describedby={errors.message ? 'message-error' : undefined}
          className={cn(fieldClass, 'mt-2 resize-y')}
          {...register('message')}
        />
        {errors.message ? (
          <p id="message-error" className={errorClass}>
            {labels.error}
          </p>
        ) : null}
      </div>

      {/* Honeypot: hidden from people and assistive tech, not from bots. */}
      <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="company">Company</label>
        <input id="company" type="text" tabIndex={-1} autoComplete="off" {...register('company')} />
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="lg" disabled={isSubmitting}>
          {isSubmitting ? labels.sending : labels.submit}
          <Icon name="send" className="h-4 w-4 rtl:-scale-x-100" />
        </Button>
        <p className="text-xs text-faint">{labels.intro}</p>
      </div>

      <div role="status" aria-live="polite" className="min-h-[1.25rem]">
        {status.state !== 'idle' ? (
          <p
            className={cn(
              'flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs leading-relaxed',
              status.state === 'success'
                ? 'border-[rgba(138,212,255,0.35)] bg-[rgba(138,212,255,0.1)] text-ink'
                : 'border-[rgba(255,150,150,0.35)] bg-[rgba(255,120,120,0.1)] text-ink',
            )}
          >
            <Icon
              name={status.state === 'success' ? 'check' : 'zap'}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
              strokeWidth={2.25}
            />
            {status.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
