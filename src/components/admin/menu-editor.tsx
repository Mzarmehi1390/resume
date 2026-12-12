'use client';
import { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, GripVertical, Plus, Trash2 } from 'lucide-react';
import { SubmitButton } from './client';

type Item = { key: number; label: string; href: string; new_tab: boolean };
let seq = 0;

export function MenuEditor({ initial, suggestions, locale, location, action }: {
  initial: { label: string; href: string; new_tab: boolean }[];
  suggestions: { label: string; href: string }[];
  locale: string;
  location: string;
  action: (fd: FormData) => Promise<void>;
}) {
  const [items, setItems] = useState<Item[]>(() => initial.map((i) => ({ ...i, key: ++seq })));
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const update = (k: number, patch: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === k ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) =>
    setItems((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const c = [...xs];
      [c[i], c[j]] = [c[j]!, c[i]!];
      return c;
    });
  const add = (label = '', href = '') => setItems((xs) => [...xs, { key: ++seq, label, href, new_tab: false }]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <form action={action} className="neu-card p-5">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="location" value={location} />
        {items.length === 0 && <p className="neu-inset rounded-2xl p-6 text-center text-sm text-muted">این منو خالی است. از ستون کناری مورد اضافه کنید.</p>}
        <ol className="grid gap-3">
          {items.map((it, i) => (
            <li key={it.key} className="neu-inset-sm grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl p-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.3fr)_auto]">
              <GripVertical size={16} className="text-subtle" aria-hidden />
              <input name="label" value={it.label} onChange={(e) => update(it.key, { label: e.target.value })} placeholder="برچسب" className="neu-input !py-2.5" dir={dir} aria-label="برچسب" required />
              <input name="href" value={it.href} onChange={(e) => update(it.key, { href: e.target.value })} placeholder="/#about یا https://" className="neu-input col-span-2 !py-2.5 sm:col-span-1" dir="ltr" aria-label="نشانی" required />
              <input type="hidden" name="new_tab" value={it.new_tab ? '1' : '0'} />
              <div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-1">
                <button type="button" title="پنجره جدید" aria-pressed={it.new_tab} onClick={() => update(it.key, { new_tab: !it.new_tab })} className={`neu-btn-sm neu-btn-icon ${it.new_tab ? 'text-accent-ink' : 'text-subtle'}`}><ExternalLink size={14} /></button>
                <button type="button" title="بالا" onClick={() => move(i, -1)} disabled={i === 0} className="neu-btn-sm neu-btn-icon disabled:opacity-40"><ArrowUp size={14} /></button>
                <button type="button" title="پایین" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="neu-btn-sm neu-btn-icon disabled:opacity-40"><ArrowDown size={14} /></button>
                <button type="button" title="حذف" onClick={() => setItems((xs) => xs.filter((x) => x.key !== it.key))} className="neu-btn-sm neu-btn-icon text-danger"><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-center justify-between gap-3">
          <button type="button" onClick={() => add()} className="neu-btn"><Plus size={16} /> پیوند دلخواه</button>
          <SubmitButton>ذخیره منو</SubmitButton>
        </div>
      </form>
      <aside className="neu-card p-5">
        <h3 className="mb-4 text-[15px]">افزودن سریع</h3>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button type="button" key={s.href} onClick={() => add(s.label, s.href)} className="neu-chip text-xs" dir="auto">
              <Plus size={12} /> {s.label}
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
