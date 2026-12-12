import { Quote } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteTestimonialAction, saveTestimonialAction } from '@/lib/actions/admin/portfolio';
import { listTestimonials } from '@/lib/repo/portfolio';
import type { Testimonial } from '@/lib/types';
import { SubmitButton } from '@/components/admin/client';
import { Card, LocaleTabs, Notice, PageHeader, Status } from '@/components/admin/ui';

export const metadata = { title: 'توصیه‌نامه‌ها' };

function TForm({ t, locale }: { t?: Testimonial; locale: string }) {
  return (
    <form action={saveTestimonialAction} className="grid gap-3" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      <input type="hidden" name="locale" value={locale} />
      {t && <input type="hidden" name="id" value={t.id} />}
      <textarea name="quote" defaultValue={t?.quote} rows={4} required placeholder="متن توصیه" className="neu-input" aria-label="متن" />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_80px] gap-3">
        <input name="author" defaultValue={t?.author} required placeholder="نام" className="neu-input font-bold" aria-label="نام" />
        <input name="role" defaultValue={t?.role} placeholder="سمت و شرکت" className="neu-input" aria-label="سمت" />
        <input name="sort" type="number" defaultValue={t?.sort ?? 0} className="neu-input text-center" dir="ltr" aria-label="ترتیب" />
      </div>
      <div className="flex items-center gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-bold"><input type="checkbox" name="published" defaultChecked={t ? !!t.published : true} className="neu-check" /> نمایش در سایت</label>
        <span className="ms-auto" />
        {t && <SubmitButton formAction={deleteTestimonialAction} variant="default" className="neu-btn-sm text-danger" confirm="حذف شود؟">حذف</SubmitButton>}
        <SubmitButton className="neu-btn-sm" variant={t ? 'default' : 'primary'}>{t ? 'ذخیره' : 'افزودن'}</SubmitButton>
      </div>
    </form>
  );
}

export default async function Testimonials({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const locale = sp.locale === 'en' ? 'en' : 'fa';
  const rows = listTestimonials(locale);
  return (
    <>
      <PageHeader title="توصیه‌نامه‌ها" description="نظر همکاران و کارفرمایان درباره شما." icon={<Quote size={20} />} />
      <LocaleTabs active={locale} base="/admin/testimonials" />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-5 lg:grid-cols-2">
        {rows.map((t) => (
          <Card key={t.id} title={t.author} actions={!t.published ? <Status value="draft" /> : undefined}>
            <TForm t={t} locale={locale} />
          </Card>
        ))}
        <Card title="توصیه‌نامه تازه" inset><TForm locale={locale} /></Card>
      </div>
    </>
  );
}
