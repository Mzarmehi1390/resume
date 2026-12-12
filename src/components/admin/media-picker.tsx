'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FileText, ImagePlus, Loader2, Search, Trash2, Upload, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PickedMedia {
  id: number;
  url: string;
  alt: string;
  mime: string;
  original_name: string;
  width: number | null;
  height: number | null;
}

const UPLOAD_ERR: Record<string, string> = {
  too_large: 'حجم فایل بیش از ۱۰ مگابایت است.',
  type: 'این نوع فایل پشتیبانی نمی‌شود.',
  empty: 'فایل خالی است.',
};

export async function uploadFile(file: File): Promise<PickedMedia> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(UPLOAD_ERR[data.error] ?? 'بارگذاری انجام نشد.');
  return data;
}

/** WordPress-style media library modal. */
export function MediaModal({ open, onClose, onSelect, type = 'image' }: { open: boolean; onClose: () => void; onSelect: (m: PickedMedia) => void; type?: 'image' | 'document' | 'all' }) {
  const [items, setItems] = useState<PickedMedia[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<PickedMedia | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(
    async (p: number, append: boolean) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/media?type=${type}&q=${encodeURIComponent(q)}&page=${p}`);
        const data = await res.json();
        setItems((prev) => (append ? [...prev, ...data.rows] : data.rows));
        setPages(data.pages);
        setPage(p);
      } finally {
        setLoading(false);
      }
    },
    [q, type],
  );

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => load(1, false), 250);
    return () => clearTimeout(t);
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError('');
    try {
      let last: PickedMedia | null = null;
      for (const f of Array.from(files)) {
        last = await uploadFile(f);
        setItems((prev) => [last!, ...prev]);
      }
      if (last) setSelected(last);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/30 p-3 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="کتابخانه رسانه" dir="rtl" className="neu-lg flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden !rounded-[28px] bg-canvas">
        <div className="flex flex-wrap items-center gap-3 p-5 pb-3">
          <h2 className="text-lg">کتابخانه رسانه</h2>
          <div className="relative ms-auto w-full sm:w-64">
            <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو…" className="neu-input !ps-10" />
          </div>
          <button type="button" className="neu-btn" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} بارگذاری
          </button>
          <button type="button" className="neu-btn-icon" onClick={onClose} aria-label="بستن">
            <X size={18} />
          </button>
          <input ref={fileRef} type="file" multiple hidden accept={type === 'image' ? 'image/*' : type === 'document' ? 'application/pdf' : 'image/*,application/pdf'} onChange={(e) => handleFiles(e.target.files)} />
        </div>
        {error && <p className="mx-5 mb-2 text-sm font-bold text-danger">{error}</p>}
        <div
          className="min-h-[260px] flex-1 overflow-y-auto p-5 pt-2"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFiles(e.dataTransfer.files);
          }}
        >
          {items.length === 0 && !loading ? (
            <button type="button" onClick={() => fileRef.current?.click()} className="neu-inset grid h-60 w-full place-items-center rounded-3xl text-muted">
              <span className="grid justify-items-center gap-3">
                <ImagePlus size={34} />
                <span className="font-bold">فایلی نیست. برای بارگذاری کلیک کنید یا فایل را اینجا رها کنید.</span>
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
              {items.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setSelected(m)}
                  onDoubleClick={() => {
                    onSelect(m);
                    onClose();
                  }}
                  className={cn('relative aspect-square overflow-hidden rounded-2xl transition', selected?.id === m.id ? 'neu-inset ring-2 ring-accent' : 'neu-sm hover:-translate-y-0.5')}
                  title={m.original_name}
                >
                  {m.mime.startsWith('image/') ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt={m.alt} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-full place-items-center p-2 text-center text-xs text-muted">
                      <FileText size={26} />
                      <span className="line-clamp-2 break-all" dir="ltr">{m.original_name}</span>
                    </span>
                  )}
                  {selected?.id === m.id && (
                    <span className="absolute end-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-white">
                      <Check size={14} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
          {page < pages && (
            <div className="mt-6 text-center">
              <button type="button" className="neu-btn-sm" onClick={() => load(page + 1, true)} disabled={loading}>
                بیشتر
              </button>
            </div>
          )}
          {loading && <Loader2 className="mx-auto mt-6 animate-spin text-muted" />}
        </div>
        <div className="neu-divider" />
        <div className="flex items-center gap-3 p-4">
          <p className="min-w-0 flex-1 truncate text-sm text-muted" dir="ltr">{selected?.original_name ?? ''}</p>
          <button type="button" className="neu-btn" onClick={onClose}>انصراف</button>
          <button
            type="button"
            className="neu-btn-primary"
            disabled={!selected}
            onClick={() => {
              if (selected) onSelect(selected);
              onClose();
            }}
          >
            انتخاب
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A form field holding a media id, with preview + choose/remove. */
export function MediaField({ name, label, initial, type = 'image', aspect = 'aspect-video' }: { name: string; label?: string; initial?: { id: number; url: string; name?: string } | null; type?: 'image' | 'document'; aspect?: string }) {
  const [value, setValue] = useState(initial ?? null);
  const [open, setOpen] = useState(false);
  return (
    <div>
      {label && <span className="neu-label">{label}</span>}
      <input type="hidden" name={name} value={value?.id ?? ''} />
      {value ? (
        <div className="grid gap-3">
          {type === 'image' ? (
            <button type="button" onClick={() => setOpen(true)} className={cn('neu-inset overflow-hidden rounded-2xl p-1.5', aspect)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value.url} alt="" className="h-full w-full rounded-xl object-cover" />
            </button>
          ) : (
            <a href={value.url} target="_blank" className="neu-inset flex items-center gap-2 rounded-2xl p-3 text-sm font-bold" dir="ltr">
              <FileText size={18} /> <span className="truncate">{value.name ?? 'file'}</span>
            </a>
          )}
          <div className="flex gap-2">
            <button type="button" className="neu-btn-sm" onClick={() => setOpen(true)}>جایگزینی</button>
            <button type="button" className="neu-btn-sm text-danger" onClick={() => setValue(null)}>
              <Trash2 size={14} /> حذف
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={cn('neu-inset grid w-full place-items-center rounded-2xl text-sm font-bold text-muted transition hover:text-accent-ink', type === 'image' ? aspect : 'h-20')}>
          <span className="flex items-center gap-2">
            {type === 'image' ? <ImagePlus size={18} /> : <FileText size={18} />} {type === 'image' ? 'انتخاب تصویر' : 'انتخاب فایل'}
          </span>
        </button>
      )}
      <MediaModal open={open} onClose={() => setOpen(false)} type={type} onSelect={(m) => setValue({ id: m.id, url: m.url, name: m.original_name })} />
    </div>
  );
}
