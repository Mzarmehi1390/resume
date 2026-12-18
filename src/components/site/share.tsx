import { Link2, Linkedin, Send, Twitter } from 'lucide-react';

/** Server-rendered share links; copying uses a small handler in public/site.js. */
export function Share({ url, title, labels }: { url: string; title: string; labels: { share: string; copy: string; copied: string } }) {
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
      <button type="button" className="neu-btn neu-btn-sm" data-copy-url={url} data-copy-label={labels.copy} data-copied-label={labels.copied}>
        <Link2 size={15} /> <span data-copy-text>{labels.copy}</span>
      </button>
    </div>
  );
}
