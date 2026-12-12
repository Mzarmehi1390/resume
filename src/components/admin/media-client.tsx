'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, CloudUpload, Copy, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { uploadFile } from './media-picker';

export function Uploader() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  async function go(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files);
    setErrors([]);
    setBusy({ done: 0, total: list.length });
    for (const [i, f] of list.entries()) {
      try {
        await uploadFile(f);
      } catch (e) {
        setErrors((x) => [...x, `${f.name}: ${(e as Error).message}`]);
      }
      setBusy({ done: i + 1, total: list.length });
    }
    setBusy(null);
    router.refresh();
  }
  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          go(e.dataTransfer.files);
        }}
        className={cn('neu-inset grid w-full place-items-center rounded-[28px] px-6 py-10 text-center transition', drag && 'ring-2 ring-accent')}
      >
        <span className="grid justify-items-center gap-3">
          <span className="neu-icon h-14 w-14 text-accent-ink">{busy ? <Loader2 className="animate-spin" /> : <CloudUpload size={24} />}</span>
          <span className="font-extrabold">{busy ? `در حال بارگذاری ${busy.done.toLocaleString('fa-IR')} از ${busy.total.toLocaleString('fa-IR')}…` : 'فایل‌ها را اینجا رها کنید یا برای انتخاب کلیک کنید'}</span>
          <span className="text-xs text-muted">JPG، PNG، WebP، GIF، AVIF یا PDF — حداکثر ۱۰ مگابایت</span>
        </span>
      </button>
      <input ref={ref} type="file" multiple hidden accept="image/*,application/pdf" onChange={(e) => go(e.target.files)} />
      {errors.map((e) => (
        <p key={e} className="mt-2 text-sm font-bold text-danger" dir="auto">{e}</p>
      ))}
    </div>
  );
}

export function CopyButton({ text, label = 'کپی نشانی' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="neu-btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(new URL(text, location.origin).href);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
    >
      {ok ? <Check size={14} /> : <Copy size={14} />} {ok ? 'کپی شد' : label}
    </button>
  );
}
