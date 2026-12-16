'use client';
import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SubmitButton({ children, className, name, value, variant = 'primary', confirm, formAction }: {
  children: React.ReactNode; className?: string; name?: string; value?: string; variant?: 'primary' | 'default' | 'danger'; confirm?: string;
  formAction?: (fd: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      formAction={formAction}
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) {
          e.preventDefault();
          return;
        }
        // Make sure the clicked button's name/value reaches the action even when the
        // browser or React leaves the submitter out of FormData.
        const form = e.currentTarget.form;
        if (name && form) {
          const hidden = Array.from(form.querySelectorAll<HTMLInputElement>('input[type="hidden"]')).find(
            (i) => i.name === name && i.dataset.submitter === name,
          );
          const input = hidden ?? document.createElement('input');
          if (!hidden) {
            input.type = 'hidden';
            input.name = name;
            input.dataset.submitter = name;
            form.appendChild(input);
          }
          input.value = value ?? '';
        }
      }}
      className={cn(variant === 'primary' ? 'neu-btn-primary' : variant === 'danger' ? 'neu-btn-danger' : 'neu-btn', className)}
    >
      {pending && <Loader2 size={15} className="animate-spin" />}
      {children}
    </button>
  );
}

/** Ticks every row checkbox in the nearest form (or the whole document, for checkboxes linked via form=""). */
export function SelectAll({ scope = 'form' }: { scope?: 'form' | 'document' }) {
  return (
    <input
      type="checkbox"
      className="neu-check"
      aria-label="انتخاب همه"
      onChange={(e) => {
        const on = e.currentTarget.checked;
        const root = scope === 'document' ? document : e.currentTarget.form;
        root?.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name="ids"]').forEach((c) => (c.checked = on));
      }}
    />
  );
}

export function AutoSubmitSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
