import { CheckCircle2, AlertCircle, Send } from 'lucide-react';
import type { Dict } from '@/lib/i18n';
import type { Locale } from '@/lib/types';

/** Server-rendered contact form; posts to /api/contact so it works without client JS. */
export function ContactForm({
  locale,
  t,
  status,
}: {
  locale: Locale;
  t: Pick<Dict, 'formName' | 'formEmail' | 'formSubject' | 'formMessage' | 'formSend' | 'formSuccess' | 'formError' | 'formRate'>;
  status?: string;
}) {
  const field = (name: string, label: string, opts: { type?: string; textarea?: boolean; required?: boolean; dir?: string } = {}) => (
    <div className={opts.textarea ? 'sm:col-span-2' : ''}>
      <label htmlFor={`c-${name}`} className="neu-label">
        {label} {opts.required && <span className="text-danger">*</span>}
      </label>
      {opts.textarea ? (
        <textarea id={`c-${name}`} name={name} rows={6} required={opts.required} className="neu-input" />
      ) : (
        <input id={`c-${name}`} name={name} type={opts.type ?? 'text'} dir={opts.dir} required={opts.required} className="neu-input" />
      )}
    </div>
  );
  const ok = status === 'sent';
  const err = status === 'invalid' || status === 'rate';
  return (
    <form method="post" action="/api/contact" className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {field('name', t.formName, { required: true })}
      {field('email', t.formEmail, { type: 'email', required: true, dir: 'ltr' })}
      <div className="sm:col-span-2">{field('subject', t.formSubject)}</div>
      {field('message', t.formMessage, { textarea: true, required: true })}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button type="submit" className="neu-btn-primary !px-8 !py-3.5">
          <Send size={17} />
          {t.formSend}
        </button>
        <p role="status" aria-live="polite" className={`inline-flex items-center gap-2 text-sm font-bold ${ok ? 'text-success' : 'text-danger'}${!ok && !err ? ' sr-only' : ''}`}>
          {ok && (<><CheckCircle2 size={17} /> {t.formSuccess}</>)}
          {status === 'invalid' && (<><AlertCircle size={17} /> {t.formError}</>)}
          {status === 'rate' && (<><AlertCircle size={17} /> {t.formRate}</>)}
        </p>
      </div>
    </form>
  );
}
