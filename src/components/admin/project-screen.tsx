import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Eye, FolderKanban } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteProjectAction, saveProjectAction } from '@/lib/actions/admin/portfolio';
import { href } from '@/lib/i18n';
import { getMedia } from '@/lib/repo/media';
import { getProject } from '@/lib/repo/portfolio';
import { mediaUrl } from '@/lib/utils';
import { SubmitButton } from './client';
import { RichEditor } from './editor';
import { MediaField } from './media-picker';
import { Card, Field, Notice, PageHeader } from './ui';

export async function ProjectScreen({ id, searchParams }: { id?: string; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const p = id ? getProject(Number(id)) : null;
  if (id && !p) notFound();
  const cover = p?.cover_media_id ? getMedia(p.cover_media_id) : undefined;
  const dir = p?.locale === 'en' ? 'ltr' : 'rtl';
  return (
    <>
      <PageHeader
        title={p ? 'ویرایش پروژه' : 'پروژه تازه'}
        icon={<FolderKanban size={20} />}
        actions={
          <>
            {p && <Link href={href(p.locale, `/projects/${p.slug}`)} target="_blank" className="neu-btn"><Eye size={16} /> مشاهده</Link>}
            <Link href="/admin/projects" className="neu-btn">همه پروژه‌ها</Link>
          </>
        }
      />
      <Notice notice={sp.notice} error={sp.error} />
      <form action={saveProjectAction} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]" key={p?.id ?? 'new'}>
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="grid min-w-0 gap-6">
          <Card>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="عنوان" htmlFor="title" className="sm:col-span-2"><input id="title" name="title" defaultValue={p?.title} required className="neu-input !text-lg !font-extrabold" dir="auto" /></Field>
              <Field label="خلاصه" htmlFor="summary" className="sm:col-span-2" help="یکی دو جمله برای کارت پروژه."><textarea id="summary" name="summary" defaultValue={p?.summary} rows={2} className="neu-input" dir="auto" /></Field>
              <Field label="دسته" htmlFor="category"><input id="category" name="category" defaultValue={p?.category} placeholder="Mobile / Web / AI" className="neu-input" dir="auto" /></Field>
              <Field label="سال" htmlFor="year"><input id="year" name="year" defaultValue={p?.year} className="neu-input" dir="ltr" /></Field>
              <Field label="نقش من" htmlFor="role"><input id="role" name="role" defaultValue={p?.role} className="neu-input" dir="auto" /></Field>
              <Field label="فناوری‌ها" htmlFor="stack" help="با ویرگول جدا کنید."><input id="stack" name="stack" defaultValue={p?.stack.join(', ')} className="neu-input" dir="ltr" /></Field>
              <Field label="نشانی نسخه زنده" htmlFor="live_url"><input id="live_url" name="live_url" type="url" defaultValue={p?.live_url} className="neu-input" dir="ltr" placeholder="https://" /></Field>
              <Field label="نشانی کد منبع" htmlFor="source_url"><input id="source_url" name="source_url" type="url" defaultValue={p?.source_url} className="neu-input" dir="ltr" placeholder="https://github.com/…" /></Field>
            </div>
          </Card>
          <div>
            <p className="neu-label mb-3">شرح کامل پروژه (Case study)</p>
            <RichEditor initial={p?.content ?? ''} dir={dir} />
          </div>
        </div>
        <aside className="grid gap-6 xl:sticky xl:top-24">
          <Card title="انتشار">
            <div className="grid gap-4">
              <Field label="زبان" htmlFor="locale">
                <select id="locale" name="locale" defaultValue={p?.locale ?? 'fa'} className="neu-input"><option value="fa">فارسی</option><option value="en">English</option></select>
              </Field>
              <Field label="وضعیت" htmlFor="status">
                <select id="status" name="status" defaultValue={p?.status ?? 'published'} className="neu-input"><option value="published">منتشرشده</option><option value="draft">پیش‌نویس</option></select>
              </Field>
              <Field label="نامک" htmlFor="slug" help="خالی = از روی عنوان"><input id="slug" name="slug" defaultValue={p?.slug} className="neu-input" dir="ltr" /></Field>
              <Field label="ترتیب نمایش" htmlFor="sort"><input id="sort" name="sort" type="number" defaultValue={p?.sort ?? 0} className="neu-input" dir="ltr" /></Field>
              <label className="flex cursor-pointer items-center gap-3 text-sm font-bold"><input type="checkbox" name="featured" defaultChecked={!!p?.featured} className="neu-check" /> پروژه ویژه (در صفحه اصلی)</label>
              <SubmitButton>{p ? 'ذخیره تغییرات' : 'افزودن پروژه'}</SubmitButton>
              {p && (
                <SubmitButton formAction={deleteProjectAction} variant="default" className="text-danger" confirm="این پروژه حذف شود؟">حذف پروژه</SubmitButton>
              )}
            </div>
          </Card>
          <Card title="تصویر کاور">
            <MediaField name="cover_media_id" initial={cover ? { id: cover.id, url: mediaUrl(cover.filename) ?? '' } : null} />
          </Card>
        </aside>
      </form>
    </>
  );
}
