import { Settings } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { saveSettingsAction } from '@/lib/actions/admin/site';
import { getGeneral, getGlobal } from '@/lib/repo/settings';
import { SubmitButton } from '@/components/admin/client';
import { Card, Field, Notice, PageHeader, Toggle } from '@/components/admin/ui';

export const metadata = { title: 'تنظیمات' };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('settings');
  const sp = await searchParams;
  const g = getGlobal();
  return (
    <>
      <PageHeader title="تنظیمات" description="مشخصات کلی سایت، خواندن و گفت‌وگو." icon={<Settings size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <form action={saveSettingsAction} className="grid items-start gap-6 lg:grid-cols-2">
        {(['fa', 'en'] as const).map((l) => {
          const s = getGeneral(l);
          const dir = l === 'en' ? 'ltr' : 'rtl';
          return (
            <Card key={l} title={l === 'fa' ? 'عمومی — فارسی' : 'General — English'}>
              <div className="grid gap-4" dir={dir}>
                <Field label={l === 'fa' ? 'عنوان سایت' : 'Site title'} htmlFor={`${l}-n`}><input id={`${l}-n`} name={`${l}_siteName`} defaultValue={s.siteName} className="neu-input" required /></Field>
                <Field label={l === 'fa' ? 'معرفی کوتاه' : 'Tagline'} htmlFor={`${l}-t`}><input id={`${l}-t`} name={`${l}_tagline`} defaultValue={s.tagline} className="neu-input" /></Field>
                <Field label={l === 'fa' ? 'توضیح متا (سئو)' : 'Meta description'} htmlFor={`${l}-d`}><textarea id={`${l}-d`} name={`${l}_description`} defaultValue={s.description} rows={3} className="neu-input" /></Field>
                <Field label={l === 'fa' ? 'متن پانویس' : 'Footer note'} htmlFor={`${l}-f`}><input id={`${l}-f`} name={`${l}_footerNote`} defaultValue={s.footerNote} className="neu-input" /></Field>
              </div>
            </Card>
          );
        })}
        <Card title="خواندن">
          <Field label="تعداد نوشته در هر صفحه وبلاگ" htmlFor="ppp"><input id="ppp" name="postsPerPage" type="number" min={1} max={30} defaultValue={g.postsPerPage} className="neu-input !w-32" dir="ltr" /></Field>
          <div className="neu-divider my-5" />
          <Toggle name="analytics" label="آمار بازدید داخلی" help="بدون کوکی و بدون سرویس شخص ثالث؛ فقط شمارش بازدید هر مسیر." defaultChecked={g.analytics} />
        </Card>
        <Card title="گفت‌وگو">
          <div className="grid gap-5">
            <Toggle name="commentsEnabled" label="فعال بودن دیدگاه‌ها در کل سایت" defaultChecked={g.commentsEnabled} />
            <Toggle name="commentModeration" label="دیدگاه‌ها پیش از انتشار تأیید شوند" help="پیشنهاد می‌شود روشن بماند." defaultChecked={g.commentModeration} />
          </div>
        </Card>
        <div className="lg:col-span-2"><SubmitButton>ذخیره تنظیمات</SubmitButton></div>
      </form>
    </>
  );
}
