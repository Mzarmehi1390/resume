'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, Copy, Eye, Globe2, History, Save, Send, Trash2 } from 'lucide-react';
import type { Post, PostType, Revision, Term } from '@/lib/types';
import { href } from '@/lib/i18n';
import { cn, slugify } from '@/lib/utils';
import { SubmitButton } from './client';
import { RichEditor } from './editor';
import { MediaField } from './media-picker';
import { restoreRevisionAction } from '@/lib/actions/admin/posts';

type Action = (fd: FormData) => Promise<void>;

function toLocalInput(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Box({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('neu-card p-5', className)}>
      <h3 className="mb-4 text-[15px]">{title}</h3>
      {children}
    </section>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  const n = value.length;
  return <span className={cn('text-xs tabular-nums', n > max ? 'text-danger' : n > max * 0.85 ? 'text-warning' : 'text-subtle')}>{n.toLocaleString('fa-IR')} / {max.toLocaleString('fa-IR')}</span>;
}

export function PostEditor(props: {
  type: PostType;
  post: Post | null;
  categories: Term[];
  checkedTerms: number[];
  tags: string;
  featured: { id: number; url: string } | null;
  authors: { id: number; name: string }[] | null;
  revisions: Revision[];
  save: Action;
  bulk: Action;
  duplicate: Action;
  canPublish: boolean;
}) {
  const { post, type } = props;
  const [title, setTitle] = useState(post?.title ?? '');
  const [slug, setSlug] = useState(post?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [locale, setLocale] = useState(post?.locale ?? 'fa');
  const [when, setWhen] = useState('');
  useEffect(() => setWhen(toLocalInput(post?.published_at ?? null)), [post?.published_at]);
  const [metaTitle, setMetaTitle] = useState(post?.meta_title ?? '');
  const [metaDesc, setMetaDesc] = useState(post?.meta_description ?? '');
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? '');
  const finalSlug = slugTouched ? slug : slugify(title);
  const published = post?.status === 'published';
  const future = when && new Date(when).getTime() > Date.now();
  const iso = when ? new Date(when).toISOString() : '';
  const base = type === 'page' ? '' : '/blog';
  const permalink = href(locale, `${base}/${finalSlug || '…'}`);
  const cats = useMemo(() => props.categories.filter((c) => c.locale === locale), [props.categories, locale]);
  const label = type === 'page' ? 'برگه' : 'نوشته';

  return (
    <>
      <form action={props.save} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <input type="hidden" name="type" value={type} />
        {post && <input type="hidden" name="id" value={post.id} />}
        {post && <input type="hidden" name="ids" value={post.id} />}
        <input type="hidden" name="published_at" value={iso} />
        <input type="hidden" name="slug" value={finalSlug} />
        <input type="hidden" name="back" value={type === 'page' ? '/admin/pages' : '/admin/posts'} />

        <div className="grid min-w-0 gap-6">
          <div>
            <label htmlFor="title" className="sr-only">عنوان</label>
            <input
              id="title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان را اینجا وارد کنید"
              dir={locale === 'en' ? 'ltr' : 'rtl'}
              className="neu-input !rounded-[22px] !py-4 !text-2xl !font-extrabold"
              required
              autoFocus={!post}
            />
            <div className="mt-3 flex flex-wrap items-center gap-2 px-2 text-[13px] text-muted">
              <Globe2 size={14} />
              <span>پیوند یکتا:</span>
              <span dir="ltr" className="font-mono text-xs">{permalink}</span>
              <input
                aria-label="نامک"
                value={finalSlug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                dir="ltr"
                className="neu-input !w-56 !rounded-xl !px-3 !py-1.5 !text-xs"
              />
              {post && (
                <Link href={`${href(post.locale, `${base}/${post.slug}`)}${published ? '' : '?preview=1'}`} target="_blank" className="neu-chip !py-1 text-xs">
                  <Eye size={13} /> {published ? 'مشاهده' : 'پیش‌نمایش'}
                </Link>
              )}
            </div>
          </div>

          <RichEditor initial={post?.content ?? ''} dir={locale === 'en' ? 'ltr' : 'rtl'} />

          <Box title="چکیده">
            <textarea name="excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={3} className="neu-input" dir={locale === 'en' ? 'ltr' : 'rtl'} placeholder="خلاصه‌ای کوتاه که در فهرست‌ها و شبکه‌های اجتماعی نمایش داده می‌شود. اگر خالی بماند، خودکار ساخته می‌شود." />
            <div className="mt-2 text-end"><Counter value={excerpt} max={300} /></div>
          </Box>

          <Box title="سئو">
            <div className="grid gap-5">
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="meta_title" className="neu-label">عنوان متا</label>
                  <Counter value={metaTitle} max={60} />
                </div>
                <input id="meta_title" name="meta_title" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} className="neu-input" placeholder={title} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="meta_description" className="neu-label">توضیح متا</label>
                  <Counter value={metaDesc} max={160} />
                </div>
                <textarea id="meta_description" name="meta_description" rows={2} value={metaDesc} onChange={(e) => setMetaDesc(e.target.value)} className="neu-input" placeholder={excerpt} />
              </div>
              <div className="neu-inset rounded-2xl p-4" dir={locale === 'en' ? 'ltr' : 'rtl'}>
                <p className="text-xs text-subtle">پیش‌نمایش در نتایج جستجو</p>
                <p className="mt-2 truncate text-[17px] font-bold text-accent-ink">{metaTitle || title || 'عنوان'}</p>
                <p className="truncate font-mono text-xs text-success" dir="ltr">{permalink}</p>
                <p className="mt-1 line-clamp-2 text-[13px] text-muted">{metaDesc || excerpt || '—'}</p>
              </div>
            </div>
          </Box>
        </div>

        <aside className="grid gap-6 xl:sticky xl:top-24">
          <Box title="انتشار">
            <dl className="mb-5 grid gap-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted">وضعیت</dt>
                <dd className="font-bold">
                  {post?.status === 'published' ? (future ? 'زمان‌بندی‌شده' : 'منتشرشده') : post?.status === 'pending' ? 'در انتظار بررسی' : post?.status === 'trash' ? 'زباله‌دان' : 'پیش‌نویس'}
                </dd>
              </div>
              {post && (
                <div className="flex items-center justify-between">
                  <dt className="text-muted">بازدید</dt>
                  <dd className="font-bold">{post.views.toLocaleString('fa-IR')}</dd>
                </div>
              )}
            </dl>
            <label htmlFor="locale" className="neu-label">زبان</label>
            <select id="locale" name="locale" value={locale} onChange={(e) => setLocale(e.target.value as 'fa' | 'en')} className="neu-input mb-4">
              <option value="fa">فارسی</option>
              <option value="en">English</option>
            </select>
            <label htmlFor="when" className="neu-label flex items-center gap-1.5"><CalendarClock size={14} /> تاریخ انتشار</label>
            <input id="when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="neu-input" dir="ltr" />
            <p className="neu-help">خالی = همین الان. تاریخ آینده یعنی انتشار زمان‌بندی‌شده.</p>
            {props.authors && (
              <>
                <label htmlFor="author_id" className="neu-label mt-4">نویسنده</label>
                <select id="author_id" name="author_id" defaultValue={post?.author_id ?? ''} className="neu-input">
                  {props.authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </>
            )}
            <div className="mt-6 grid gap-3">
              {props.canPublish ? (
                <SubmitButton name="intent" value="publish">
                  <Send size={16} /> {published ? 'به‌روزرسانی' : future ? 'زمان‌بندی' : 'انتشار'}
                </SubmitButton>
              ) : (
                <SubmitButton name="intent" value="pending">
                  <Send size={16} /> ارسال برای بررسی
                </SubmitButton>
              )}
              {!published && (
                <SubmitButton name="intent" value="draft" variant="default">
                  <Save size={16} /> ذخیره پیش‌نویس
                </SubmitButton>
              )}
              {published && (
                <SubmitButton name="intent" value="draft" variant="default">
                  بازگرداندن به پیش‌نویس
                </SubmitButton>
              )}
            </div>
            {post && (
              <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-ink/5 pt-4">
                <SubmitButton formAction={props.duplicate} variant="default" className="neu-btn-sm">
                  <Copy size={14} /> رونوشت
                </SubmitButton>
                <SubmitButton formAction={props.bulk} variant="default" className="neu-btn-sm text-danger" confirm={`این ${label} به زباله‌دان منتقل شود؟`}>
                  <Trash2 size={14} /> زباله‌دان
                </SubmitButton>
              </div>
            )}
          </Box>

          {type === 'post' ? (
            <>
              <Box title="دسته‌ها">
                {cats.length ? (
                  <div className="grid max-h-56 gap-2.5 overflow-y-auto p-1">
                    {cats.map((c) => (
                      <label key={c.id} className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
                        <input type="checkbox" name="categories" value={c.id} defaultChecked={props.checkedTerms.includes(c.id)} className="neu-check" />
                        {c.name}
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">دسته‌ای برای این زبان وجود ندارد.</p>
                )}
                <Link href="/admin/terms?tax=category" className="mt-4 inline-block text-xs font-bold text-accent-ink">+ مدیریت دسته‌ها</Link>
              </Box>
              <Box title="برچسب‌ها">
                <input name="tags" defaultValue={props.tags} className="neu-input" placeholder="طراحی، ری‌اکت، …" />
                <p className="neu-help">با ویرگول جدا کنید. برچسب‌های تازه خودکار ساخته می‌شوند.</p>
              </Box>
            </>
          ) : (
            <Box title="ویژگی‌های برگه">
              <label htmlFor="template" className="neu-label">قالب</label>
              <select id="template" name="template" defaultValue={post?.template ?? 'default'} className="neu-input mb-4">
                <option value="default">پیش‌فرض (ستون خواندنی)</option>
                <option value="full-width">تمام‌عرض</option>
              </select>
              <label htmlFor="menu_order" className="neu-label">ترتیب</label>
              <input id="menu_order" name="menu_order" type="number" defaultValue={post?.menu_order ?? 0} className="neu-input" dir="ltr" />
            </Box>
          )}

          <Box title="تصویر شاخص">
            <MediaField name="featured_media_id" initial={props.featured} />
          </Box>

          <Box title="گفت‌وگو">
            <div className="grid gap-3">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
                <input type="checkbox" name="comments_open" defaultChecked={post ? !!post.comments_open : type === 'post'} className="neu-check" /> اجازه دیدگاه
              </label>
              {type === 'post' && (
                <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
                  <input type="checkbox" name="pinned" defaultChecked={!!post?.pinned} className="neu-check" /> سنجاق در بالای وبلاگ
                </label>
              )}
            </div>
          </Box>
        </aside>
      </form>

      {props.revisions.length > 0 && (
        <section className="neu-card mt-6 p-5 xl:me-[364px]">
          <h3 className="mb-4 flex items-center gap-2 text-[15px]"><History size={17} /> نسخه‌های پیشین ({props.revisions.length.toLocaleString('fa-IR')})</h3>
          <ul className="grid gap-2">
            {props.revisions.slice(0, 15).map((r) => (
              <li key={r.id} className="neu-inset-sm flex flex-wrap items-center gap-3 rounded-2xl px-4 py-2.5 text-sm">
                <span className="font-bold">{r.title}</span>
                <span className="text-muted">{r.author_name ?? '—'}</span>
                <time className="text-subtle">{new Date(r.created_at).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' })}</time>
                <span className="ms-auto"><RevisionRestore id={r.id} /></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function RevisionRestore({ id }: { id: number }) {
  return (
    <form action={restoreRevisionAction}>
      <input type="hidden" name="revision" value={id} />
      <SubmitButton variant="default" className="neu-btn-sm" confirm="محتوای فعلی با این نسخه جایگزین شود؟ (نسخه فعلی در تاریخچه می‌ماند)">بازیابی</SubmitButton>
    </form>
  );
}
