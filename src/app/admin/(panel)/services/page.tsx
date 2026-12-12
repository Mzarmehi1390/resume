import { Layers } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteServiceAction, saveServiceAction } from '@/lib/actions/admin/portfolio';
import { listServices } from '@/lib/repo/portfolio';
import type { Service } from '@/lib/types';
import { Icon, ICON_NAMES } from '@/components/ui/icon';
import { SubmitButton } from '@/components/admin/client';
import { Card, LocaleTabs, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'خدمات' };

function ServiceForm({ s, locale }: { s?: Service; locale: string }) {
  return (
    <form action={saveServiceAction} className="grid gap-3" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      <input type="hidden" name="locale" value={locale} />
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid grid-cols-[minmax(0,1fr)_130px_80px] gap-3">
        <input name="title" defaultValue={s?.title} placeholder="عنوان خدمت" required className="neu-input font-bold" aria-label="عنوان" />
        <select name="icon" defaultValue={s?.icon ?? 'code'} className="neu-input" aria-label="آیکون">
          {ICON_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <input name="sort" type="number" defaultValue={s?.sort ?? 0} className="neu-input text-center" dir="ltr" aria-label="ترتیب" />
      </div>
      <textarea name="description" defaultValue={s?.description} rows={3} placeholder="توضیح کوتاه" className="neu-input" aria-label="توضیح" />
      <div className="flex justify-end gap-2">
        {s && <SubmitButton formAction={deleteServiceAction} variant="default" className="neu-btn-sm text-danger" confirm="حذف شود؟">حذف</SubmitButton>}
        <SubmitButton className="neu-btn-sm" variant={s ? 'default' : 'primary'}>{s ? 'ذخیره' : 'افزودن خدمت'}</SubmitButton>
      </div>
    </form>
  );
}

export default async function Services({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const locale = sp.locale === 'en' ? 'en' : 'fa';
  const rows = listServices(locale);
  return (
    <>
      <PageHeader title="خدمات" description="کارت‌های بخش «چه کاری انجام می‌دهم»." icon={<Layers size={20} />} />
      <LocaleTabs active={locale} base="/admin/services" />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-5 lg:grid-cols-2">
        {rows.map((s) => (
          <Card key={s.id} title={<span className="flex items-center gap-3"><span className="neu-icon h-10 w-10 text-accent-ink"><Icon name={s.icon} size={18} /></span>{s.title}</span>}>
            <ServiceForm s={s} locale={locale} />
          </Card>
        ))}
        <Card title="خدمت تازه" inset><ServiceForm locale={locale} /></Card>
      </div>
    </>
  );
}
