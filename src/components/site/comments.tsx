'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { CornerDownLeft, Loader2, MessageSquarePlus, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { submitComment, type FormState } from '@/lib/actions/public';
import type { Dict } from '@/lib/i18n';

interface C {
  id: number;
  parent_id: number | null;
  author_name: string;
  content: string;
  date: string;
}

export function Comments({ postId, comments, open, t, signedInAs }: { postId: number; comments: C[]; open: boolean; t: Dict; signedInAs: string | null }) {
  const [replyTo, setReplyTo] = useState<C | null>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(submitComment, { status: 'idle' });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === 'success') {
      form.current?.reset();
      setReplyTo(null);
    }
  }, [state]);
  const roots = comments.filter((c) => !c.parent_id);
  const children = (id: number) => comments.filter((c) => c.parent_id === id);
  const err = (k: string) => (state.errors?.[k] ? (t[state.errors[k] as keyof Dict] as string) ?? t.required : undefined);

  const Item = ({ c, depth }: { c: C; depth: number }) => (
    <li id={`comment-${c.id}`} className={depth ? 'ms-6 mt-4 sm:ms-12' : ''}>
      <article className={depth ? 'neu-inset rounded-2xl p-5' : 'neu p-5 sm:p-6'}>
        <header className="flex items-center gap-3">
          <span className="neu-icon h-10 w-10 rounded-full text-sm font-black">{c.author_name.slice(0, 1)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold">{c.author_name}</p>
            <p className="text-xs text-muted">{c.date}</p>
          </div>
          {open && depth === 0 && (
            <button
              type="button"
              className="neu-btn neu-btn-sm"
              onClick={() => {
                setReplyTo(c);
                form.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
            >
              <CornerDownLeft size={14} /> {t.reply}
            </button>
          )}
        </header>
        <p className="mt-4 whitespace-pre-line text-[15px] leading-8">{c.content}</p>
      </article>
      {children(c.id).length > 0 && (
        <ul>
          {children(c.id).map((r) => (
            <Item key={r.id} c={r} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );

  return (
    <section id="comments" className="mt-20 scroll-mt-28" aria-labelledby="comments-title">
      <h2 id="comments-title" className="flex items-center gap-3 text-2xl">
        <span className="neu-icon h-11 w-11"><MessageSquarePlus size={19} /></span>
        {t.comments} <span className="neu-chip-inset">{comments.length}</span>
      </h2>
      {roots.length ? (
        <ul className="mt-8 grid gap-5">
          {roots.map((c) => (
            <Item key={c.id} c={c} depth={0} />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-muted">{t.noComments}</p>
      )}

      {open ? (
        <form ref={form} action={action} className="neu-lg mt-10 grid gap-5 p-6 sm:grid-cols-2 sm:p-8" noValidate>
          <h3 className="text-xl sm:col-span-2">{t.leaveComment}</h3>
          {replyTo && (
            <div className="neu-chip-inset w-fit !py-2 sm:col-span-2">
              {t.replyingTo} <strong className="text-ink">{replyTo.author_name}</strong>
              <button type="button" onClick={() => setReplyTo(null)} aria-label={t.cancelReply} className="ms-1 hover:text-danger">
                <X size={14} />
              </button>
            </div>
          )}
          <input type="hidden" name="postId" value={postId} />
          <input type="hidden" name="parentId" value={replyTo?.id ?? ''} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          {!signedInAs && (
            <>
              <div>
                <label className="neu-label" htmlFor="cm-name">{t.commentName}</label>
                <input id="cm-name" name="name" className="neu-input" required aria-invalid={!!err('name')} />
                {err('name') && <p className="neu-error">{err('name')}</p>}
              </div>
              <div>
                <label className="neu-label" htmlFor="cm-email">{t.commentEmail}</label>
                <input id="cm-email" name="email" type="email" dir="ltr" className="neu-input" required aria-invalid={!!err('email')} />
                {err('email') && <p className="neu-error">{err('email')}</p>}
              </div>
            </>
          )}
          <div className="sm:col-span-2">
            <label className="neu-label" htmlFor="cm-body">{t.commentBody}</label>
            <textarea id="cm-body" name="content" rows={5} className="neu-input" required aria-invalid={!!err('content')} />
            {err('content') && <p className="neu-error">{err('content')}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <button type="submit" className="neu-btn-primary" disabled={pending}>
              {pending && <Loader2 size={16} className="animate-spin" />} {t.commentSubmit}
            </button>
            <p role="status" aria-live="polite" className="text-sm font-bold">
              {state.status === 'success' && (
                <span className="inline-flex items-center gap-2 text-success">
                  <CheckCircle2 size={16} /> {state.message === 'published' ? t.commentPublished : t.commentPending}
                </span>
              )}
              {state.status === 'error' && !state.errors && <span className="inline-flex items-center gap-2 text-danger"><AlertCircle size={16} /> {t.formError}</span>}
              {state.status === 'rate' && <span className="inline-flex items-center gap-2 text-danger"><AlertCircle size={16} /> {t.formRate}</span>}
            </p>
          </div>
        </form>
      ) : (
        <p className="neu-inset mt-10 rounded-2xl p-5 text-sm font-bold text-muted">{t.commentsClosed}</p>
      )}
    </section>
  );
}
