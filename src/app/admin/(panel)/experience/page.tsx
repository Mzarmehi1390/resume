import { Briefcase, GraduationCap, Plus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteExperienceAction, saveExperienceAction } from '@/lib/actions/admin/portfolio';
import { listExperience } from '@/lib/repo/portfolio';
import type { Experience } from '@/lib/types';
import { SubmitButton } from '@/components/admin/client';
import { Card, Empty, Field, LocaleTabs, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'سوابق' };

function ExpForm({ e, locale }: { e?: Experience; locale: string }) {
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  return (
    <form action={saveExperienceAction} className="grid gap-4 sm:grid-cols-2" dir={dir}>
      <input type="hidden" name="locale" value={locale} />
      {e && <input type="hidden" name="id" value={e.id} />}
      <Field label="نوع" htmlFor={`kind-${e?.id}`}>
        <select id={`kind-${e?.id}`} name="kind" defaultValue={e?.kind ?? 'work'} className="neu-input"><option value="work">سابقه کاری</option><option value="education">تحصیلات</option></select>
      </Field>
      <Field label="سازمان / دانشگاه" htmlFor={`org-${e?.id}`}><input id={`org-${e?.id}`} name="organization" defaultValue={e?.organization} required className="neu-input" /></Field>
      <Field label="سمت / رشته" htmlFor={`t-${e?.id}`}><input id={`t-${e?.id}`} name="title" defaultValue={e?.title} required className="neu-input" /></Field>
      <Field label="بازه زمانی" htmlFor={`p-${e?.id}`}><input id={`p-${e?.id}`} name="period" defaultValue={e?.period} placeholder="۱۴۰۰ — اکنون" className="neu-input" /></Field>
      <Field label="مکان" htmlFor={`l-${e?.id}`}><input id={`l-${e?.id}`} name="location" defaultValue={e?.location} className="neu-input" /></Field>
      <Field label="ترتیب" htmlFor={`s-${e?.id}`}><input id={`s-${e?.id}`} name="sort" type="number" defaultValue={e?.sort ?? 0} className="neu-input" dir="ltr" /></Field>
      <Field label="شرح" htmlFor={`d-${e?.id}`} className="sm:col-span-2" help="هر دستاورد در یک خط."><textarea id={`d-${e?.id}`} name="description" defaultValue={e?.description} rows={4} className="neu-input" /></Field>
      <Field label="فناوری‌ها" htmlFor={`st-${e?.id}`} className="sm:col-span-2"><input id={`st-${e?.id}`} name="stack" defaultValue={e?.stack.join(', ')} className="neu-input" dir="ltr" /></Field>
      <label className="flex cursor-pointer items-center gap-3 text-sm font-bold"><input type="checkbox" name="current" defaultChecked={!!e?.current} className="neu-check" /> هم‌اکنون مشغولم</label>
      <div className="flex justify-end gap-2">
        {e && <SubmitButton formAction={deleteExperienceAction} variant="default" className="text-danger" confirm="حذف شود؟">حذف</SubmitButton>}
        <SubmitButton>{e ? 'ذخیره' : 'افزودن'}</SubmitButton>
      </div>
    </form>
  );
}

export default async function ExperiencePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const locale = sp.locale === 'en' ? 'en' : 'fa';
  const rows = listExperience(locale);
  return (
    <>
      <PageHeader title="سوابق کاری و تحصیلی" description="خط زمانی رزومه شما." icon={<Briefcase size={20} />} />
      <LocaleTabs active={locale} base="/admin/experience" />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-4">
        {rows.length === 0 && <Empty title="سابقه‌ای ثبت نشده" />}
        {rows.map((e) => (
          <details key={e.id} className="neu-card group p-5">
            <summary className="flex cursor-pointer list-none items-center gap-4">
              <span className="neu-icon h-11 w-11 shrink-0 text-accent-ink">{e.kind === 'education' ? <GraduationCap size={18} /> : <Briefcase size={18} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold" dir="auto">{e.title} — {e.organization}</span>
                <span className="block text-xs text-muted">{e.period}{e.current ? ' · فعلی' : ''}</span>
              </span>
              <span className="neu-btn-sm">ویرایش</span>
            </summary>
            <div className="neu-divider my-5" />
            <ExpForm e={e} locale={locale} />
          </details>
        ))}
        <Card title={<span className="flex items-center gap-2"><Plus size={18} /> افزودن سابقه</span>}>
          <ExpForm locale={locale} />
        </Card>
      </div>
    </>
  );
}
