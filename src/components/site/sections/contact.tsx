'use client';
import { useActionState, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, Send, Loader2 } from 'lucide-react';
import { submitContact, type FormState } from '@/lib/actions/public';
import type { Dict } from '@/lib/i18n';
import type { Locale } from '@/lib/types';
import { cn } from '@/lib/utils';

export function ContactForm({ locale, t }: { locale: Locale; t: Pick<Dict, 'formName' | 'formEmail' | 'formSubject' | 'formMessage' | 'formSend' | 'formSending' | 'formSuccess' | 'formError' | 'formRate' | 'required' | 'invalidEmail' | 'tooShort'> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitContact, { status: 'idle' });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === 'success') ref.current?.reset();
  }, [state]);
  const err = (k: string) => {
    const e = state.errors?.[k];
    return e ? (t[e as keyof typeof t] ?? t.required) : undefined;
  };
  const field = (name: string, label: string, opts: { type?: string; textarea?: boolean; required?: boolean; dir?: string } = {}) => {
    const e = err(name);
    return (
      <div className={opts.textarea ? 'sm:col-span-2' : ''}>
        <label htmlFor={`c-${name}`} className="neu-label">
          {label} {opts.required && <span className="text-danger">*</span>}
        </label>
        {opts.textarea ? (
          <textarea id={`c-${name}`} name={name} rows={6} required={opts.required} className="neu-input" aria-invalid={!!e} aria-describedby={e ? `c-${name}-e` : undefined} />
        ) : (
          <input id={`c-${name}`} name={name} type={opts.type ?? 'text'} dir={opts.dir} required={opts.required} className="neu-input" aria-invalid={!!e} aria-describedby={e ? `c-${name}-e` : undefined} />
        )}
        {e && <p id={`c-${name}-e`} className="neu-error">{e}</p>}
      </div>
    );
  };
  return (
    <form ref={ref} action={action} className="grid gap-5 sm:grid-cols-2" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {field('name', t.formName, { required: true })}
      {field('email', t.formEmail, { type: 'email', required: true, dir: 'ltr' })}
      <div className="sm:col-span-2">{field('subject', t.formSubject)}</div>
      {field('message', t.formMessage, { textarea: true, required: true })}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" className="neu-btn-primary !px-8 !py-3.5" disabled={pending}>
          {pending ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
          {pending ? t.formSending : t.formSend}
        </button>
        <p
          role="status"
          aria-live="polite"
          className={cn(
            'inline-flex items-center gap-2 text-sm font-bold',
            state.status === 'success' ? 'text-success' : 'text-danger',
            state.status === 'idle' && 'sr-only',
          )}
        >
          {state.status === 'success' && (<><CheckCircle2 size={17} /> {t.formSuccess}</>)}
          {state.status === 'error' && (<><AlertCircle size={17} /> {t.formError}</>)}
          {state.status === 'rate' && (<><AlertCircle size={17} /> {t.formRate}</>)}
        </p>
      </div>
    </form>
  );
}
