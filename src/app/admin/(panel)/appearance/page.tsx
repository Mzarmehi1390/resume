import { Palette } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { saveAppearanceAction } from '@/lib/actions/admin/site';
import { getGlobal } from '@/lib/repo/settings';
import { ACCENTS, SECTION_KEYS } from '@/lib/types';
import { SubmitButton } from '@/components/admin/client';
import { Card, Notice, PageHeader, Toggle } from '@/components/admin/ui';

export const metadata = { title: 'نمای سایت' };

const ACCENT_LABEL: Record<string, string> = { indigo: 'نیلی', violet: 'بنفش', sky: 'آسمانی', teal: 'فیروزه‌ای', rose: 'گلبهی', amber: 'کهربایی' };
const SECTION_LABEL: Record<string, string> = { about: 'درباره من', services: 'خدمات', skills: 'مهارت‌ها', experience: 'سوابق', projects: 'پروژه‌ها', testimonials: 'توصیه‌نامه‌ها', blog: 'وبلاگ', contact: 'تماس' };

export default async function Appearance({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('appearance');
  const sp = await searchParams;
  const g = getGlobal();
  return (
    <>
      <PageHeader title="نمای سایت" description="رنگ، حالت پیش‌فرض و بخش‌های صفحه اصلی." icon={<Palette size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <form action={saveAppearanceAction} className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="رنگ تأکیدی">
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6">
            {ACCENTS.map((a) => (
              <label key={a} data-accent={a} className="group cursor-pointer text-center">
                <input type="radio" name="accent" value={a} defaultChecked={g.accent === a} className="peer sr-only" />
                <span className="neu-sm mx-auto grid h-16 w-16 place-items-center rounded-full transition peer-checked:neu-inset peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  <span className="h-8 w-8 rounded-full bg-accent shadow-[0_6px_14px_-4px_rgb(var(--accent)/0.7)]" />
                </span>
                <span className="mt-2 block text-xs font-bold text-muted peer-checked:text-accent-ink">{ACCENT_LABEL[a]}</span>
              </label>
            ))}
          </div>
        </Card>
        <Card title="حالت پیش‌فرض">
          <div className="grid grid-cols-3 gap-3">
            {[['light', 'روشن'], ['dark', 'تیره'], ['system', 'مطابق سیستم']].map(([v, l]) => (
              <label key={v} className="cursor-pointer">
                <input type="radio" name="defaultTheme" value={v} defaultChecked={g.defaultTheme === v} className="peer sr-only" />
                <span className="neu-sm block rounded-2xl px-3 py-4 text-center text-sm font-bold transition peer-checked:neu-inset peer-checked:text-accent-ink">{l}</span>
              </label>
            ))}
          </div>
          <p className="neu-help mt-3">بازدیدکننده همیشه می‌تواند با دکمه بالای سایت حالت را تغییر دهد.</p>
          <div className="neu-divider my-5" />
          <Toggle name="showAvailability" label="نمایش نشان «آماده همکاری»" defaultChecked={g.showAvailability} />
        </Card>
        <Card title="بخش‌های صفحه اصلی" className="lg:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {SECTION_KEYS.map((k) => (
              <div key={k} className="neu-inset-sm rounded-2xl p-4">
                <Toggle name={`section_${k}`} label={SECTION_LABEL[k] ?? k} defaultChecked={g.sections[k]} />
              </div>
            ))}
          </div>
        </Card>
        <div className="lg:col-span-2"><SubmitButton>ذخیره نما</SubmitButton></div>
      </form>
    </>
  );
}
