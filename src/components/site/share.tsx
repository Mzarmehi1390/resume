'use client';
import { useState } from 'react';
import { Check, Link2, Linkedin, Send, Twitter } from 'lucide-react';

export function Share({ url, title, labels }: { url: string; title: string; labels: { share: string; copy: string; copied: string } }) {
  const [done, setDone] = useState(false);
  const u = encodeURIComponent(url);
  const tt = encodeURIComponent(title);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm font-bold text-muted">{labels.share}</span>
      <a className="neu-btn neu-btn-icon neu-btn-sm" href={`https://twitter.com/intent/tweet?url=${u}&text=${tt}`} target="_blank" rel="noopener noreferrer" aria-label="X">
        <Twitter size={15} />
      </a>
      <a className="neu-btn neu-btn-icon neu-btn-sm" href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
        <Linkedin size={15} />
      </a>
      <a className="neu-btn neu-btn-icon neu-btn-sm" href={`https://t.me/share/url?url=${u}&text=${tt}`} target="_blank" rel="noopener noreferrer" aria-label="Telegram">
        <Send size={15} />
      </a>
      <button
        type="button"
        className="neu-btn neu-btn-sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setDone(true);
            setTimeout(() => setDone(false), 1800);
          } catch {}
        }}
      >
        {done ? <Check size={15} /> : <Link2 size={15} />} {done ? labels.copied : labels.copy}
      </button>
    </div>
  );
}
