import { Palette } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { saveAppearanceAction } from '@/lib/actions/admin/site';
import { getGlobal } from '@/lib/repo/settings';
import { ACCENTS, SECTION_KEYS } from '@/lib/types';
import { SubmitButton } from '@/components/admin/client';
import { Card, Notice, PageHeader, Toggle } from '@/components/admin/ui';

export const metadata = { title: 'نمای سایت' };

const ACCENT_LABEL: Record<string, string> = { indigo: 'نیلی', violet: 'بنفش', sky: 'آسمانی', teal: 'فیروزه‌ای', rose: 'گلبهی', amber: 'کهربایی' };

// Per-accent CSS variable triplets (light theme) so each swatch renders its own
// colour instead of inheriting the page-level accent. Keeps the swatch colour
// stable regardless of cascade/specificity.
const ACCENT_VARS: Record<string, { accent: string; accent2: string; ink: string }> = {
  indigo: { accent: '79 95 239', accent2: '128 104 255', ink: '60 74 214' },
  violet: { accent: '124 77 230', accent2: '190 100 240', ink: '108 60 214' },
  sky: { accent: '2 120 200', accent2: '40 170 230', ink: '2 102 170' },
  teal: { accent: '8 128 120', accent2: '20 170 150', ink: '6 110 104' },
  rose: { accent: '214 50 100', accent2: '245 100 120', ink: '190 34 84' },
  amber: { accent: '190 100 10', accent2: '230 150 30', ink: '160 82 6' },
};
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
              <label key={a} data-accent={a} className="group cursor-pointer text-center" style={{ ['--accent' as string]: ACCENT_VARS[a].accent, ['--accent-2' as string]: ACCENT_VARS[a].accent2, ['--accent-ink' as string]: ACCENT_VARS[a].ink }}>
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
