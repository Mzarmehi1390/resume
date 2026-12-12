import Link from 'next/link';
import { FileText, ImageIcon, Search, X } from 'lucide-react';
import { can, requireUser } from '@/lib/auth';
import { deleteMediaAction, updateMediaAction } from '@/lib/actions/admin/content';
import { getMedia, listMedia, mediaStats } from '@/lib/repo/media';
import { cn, formatBytes, formatDateTime, mediaUrl, toDigits } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { CopyButton, Uploader } from '@/components/admin/media-client';
import { AdminPagination, Empty, Field, Notice, PageHeader, Tabs } from '@/components/admin/ui';

export const metadata = { title: 'رسانه' };

export default async function MediaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser('media');
  const sp = await searchParams;
  const type = sp.type === 'image' || sp.type === 'document' ? sp.type : 'all';
  const res = listMedia({ q: sp.q, type, page: Number(sp.page) || 1, perPage: 36 });
  const item = sp.item ? getMedia(Number(sp.item)) : undefined;
  const mayManage = !!item && (can(user, 'posts:all') || item.uploaded_by === user.id);
  const stats = mediaStats();
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ type: sp.type, q: sp.q, page: sp.page, ...patch })) if (v) p.set(k, String(v));
    return `/admin/media${p.size ? `?${p}` : ''}`;
  };
  return (
    <>
      <PageHeader title="کتابخانه رسانه" description={`${toDigits(stats.n, 'fa')} فایل · ${formatBytes(stats.bytes)}`} icon={<ImageIcon size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <Uploader />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs active={type} items={[{ key: 'all', label: 'همه', href: qs({ type: undefined, page: undefined }) }, { key: 'image', label: 'تصاویر', href: qs({ type: 'image', page: undefined }) }, { key: 'document', label: 'اسناد', href: qs({ type: 'document', page: undefined }) }]} />
        <form className="relative mb-6 ms-auto w-full sm:w-72" action="/admin/media">
          {sp.type && <input type="hidden" name="type" value={sp.type} />}
          <Search size={16} className="absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={sp.q} placeholder="جستجوی رسانه…" className="neu-input !ps-10" />
        </form>
      </div>
      <div className={cn('grid items-start gap-6', item && 'lg:grid-cols-[minmax(0,1fr)_360px]')}>
        {res.rows.length === 0 ? (
          <Empty title="رسانه‌ای پیدا نشد" icon={<ImageIcon size={26} />} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
            {res.rows.map((m) => (
              <Link key={m.id} href={qs({ item: m.id })} scroll={false} className={cn('relative aspect-square overflow-hidden rounded-[22px] p-1.5 transition', item?.id === m.id ? 'neu-inset ring-2 ring-accent' : 'neu-sm hover:-translate-y-0.5')} title={m.original_name}>
                {m.mime.startsWith('image/') ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(m.filename) ?? undefined} alt={m.alt} loading="lazy" className="h-full w-full rounded-2xl object-cover" />
                ) : (
                  <span className="grid h-full place-items-center p-2 text-center text-xs text-muted">
                    <span className="grid justify-items-center gap-2"><FileText size={28} /><span className="line-clamp-2 break-all" dir="ltr">{m.original_name}</span></span>
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
        {item && (
          <aside className="neu-card p-5 lg:sticky lg:top-24">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[15px]">جزئیات پیوست</h3>
              <Link href={qs({ item: undefined })} scroll={false} className="neu-btn-sm neu-btn-icon" aria-label="بستن"><X size={15} /></Link>
            </div>
            {item.mime.startsWith('image/') ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(item.filename) ?? undefined} alt={item.alt} className="neu-inset mb-4 max-h-64 w-full rounded-2xl object-contain p-2" />
            ) : (
              <a href={mediaUrl(item.filename) ?? '#'} target="_blank" className="neu-inset mb-4 grid h-32 place-items-center rounded-2xl text-muted"><FileText size={34} /></a>
            )}
            <dl className="mb-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
              <dt className="text-muted">نام فایل</dt><dd className="truncate font-mono" dir="ltr">{item.original_name}</dd>
              <dt className="text-muted">نوع</dt><dd className="font-mono" dir="ltr">{item.mime}</dd>
              <dt className="text-muted">حجم</dt><dd>{formatBytes(item.size)}</dd>
              {item.width && <><dt className="text-muted">ابعاد</dt><dd dir="ltr" className="text-end">{item.width} × {item.height}</dd></>}
              <dt className="text-muted">بارگذاری</dt><dd>{formatDateTime(item.created_at, 'fa')}</dd>
            </dl>
            {mayManage && <form action={updateMediaAction} className="grid gap-4" key={item.id}>
              <input type="hidden" name="id" value={item.id} />
              <Field label="متن جایگزین (alt)" htmlFor="alt" help="برای دسترس‌پذیری و سئو، تصویر را توصیف کنید."><input id="alt" name="alt" defaultValue={item.alt} className="neu-input" /></Field>
              <Field label="عنوان" htmlFor="mtitle"><input id="mtitle" name="title" defaultValue={item.title} className="neu-input" /></Field>
              <SubmitButton>ذخیره</SubmitButton>
            </form>}
            <div className="mt-4 flex flex-wrap gap-2">
              <CopyButton text={mediaUrl(item.filename) ?? ''} />
              <a href={mediaUrl(item.filename) ?? '#'} target="_blank" className="neu-btn-sm">باز کردن</a>
              {mayManage && <form action={deleteMediaAction} className="ms-auto">
                <input type="hidden" name="id" value={item.id} />
                <SubmitButton variant="default" className="neu-btn-sm text-danger" confirm="این فایل برای همیشه حذف شود؟ هر جا استفاده شده باشد، از کار می‌افتد.">حذف همیشگی</SubmitButton>
              </form>}
            </div>
          </aside>
        )}
      </div>
      <AdminPagination page={res.page} pages={res.pages} href={(n) => qs({ page: n, item: undefined })} />
    </>
  );
}
