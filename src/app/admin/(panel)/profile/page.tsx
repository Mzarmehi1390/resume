import { UserRound } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { saveProfileAction } from '@/lib/actions/admin/portfolio';
import { getMedia } from '@/lib/repo/media';
import { getGlobal, getProfile } from '@/lib/repo/settings';
import { mediaUrl } from '@/lib/utils';
import { ICON_NAMES } from '@/components/ui/icon';
import { SubmitButton } from '@/components/admin/client';
import { MediaField } from '@/components/admin/media-picker';
import { Card, Field, LocaleTabs, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'پروفایل و رزومه' };

export default async function Profile({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const locale = sp.locale === 'en' ? 'en' : 'fa';
  const p = getProfile(locale);
  const g = getGlobal();
  const avatar = g.avatarId ? getMedia(g.avatarId) : undefined;
  const resume = g.resumeMediaId ? getMedia(g.resumeMediaId) : undefined;
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const stats = [...p.stats, ...Array(Math.max(0, 4 - p.stats.length)).fill({ value: '', label: '' })].slice(0, 6);
  const socials = [...g.socials, ...Array(Math.max(0, 6 - g.socials.length)).fill({ label: '', href: '', icon: 'globe' })];
  return (
    <>
      <PageHeader title="پروفایل و رزومه" description="اطلاعاتی که در بخش معرفی، درباره من و رزومه نمایش داده می‌شود." icon={<UserRound size={20} />} />
      <LocaleTabs active={locale} base="/admin/profile" />
      <Notice notice={sp.notice} error={sp.error} />
      <form action={saveProfileAction} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]" key={locale}>
        <input type="hidden" name="locale" value={locale} />
        <div className="grid gap-6">
          <Card title={`معرفی (${locale === 'fa' ? 'فارسی' : 'English'})`}>
            <div className="grid gap-5 sm:grid-cols-2" dir={dir}>
              <Field label="نام کامل" htmlFor="name"><input id="name" name="name" defaultValue={p.name} required className="neu-input" /></Field>
              <Field label="عنوان شغلی" htmlFor="role"><input id="role" name="role" defaultValue={p.role} className="neu-input" /></Field>
              <Field label="تیتر اصلی (Hero)" htmlFor="headline" className="sm:col-span-2"><input id="headline" name="headline" defaultValue={p.headline} className="neu-input" /></Field>
              <Field label="درباره من" htmlFor="bio" className="sm:col-span-2" help="پاراگراف‌ها را با یک خط خالی جدا کنید."><textarea id="bio" name="bio" defaultValue={p.bio} rows={7} className="neu-input" /></Field>
              <Field label="موقعیت" htmlFor="location"><input id="location" name="location" defaultValue={p.location} className="neu-input" /></Field>
              <Field label="وضعیت همکاری" htmlFor="availability"><input id="availability" name="availability" defaultValue={p.availability} className="neu-input" /></Field>
            </div>
          </Card>
          <Card title="آمار و دستاوردها">
            <div className="grid gap-3" dir={dir}>
              {stats.map((s, i) => (
                <div key={i} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
                  <input name="stat_value" defaultValue={s.value} placeholder="+۸" className="neu-input text-center font-black" aria-label="مقدار" />
                  <input name="stat_label" defaultValue={s.label} placeholder="سال تجربه" className="neu-input" aria-label="عنوان" />
                </div>
              ))}
            </div>
          </Card>
          <Card title="راه‌های ارتباطی و شبکه‌های اجتماعی" actions={<span className="text-xs text-muted">برای هر دو زبان مشترک است</span>}>
            <div className="mb-5 grid gap-5 sm:grid-cols-2">
              <Field label="ایمیل عمومی" htmlFor="email"><input id="email" name="email" type="email" defaultValue={g.email} dir="ltr" className="neu-input" /></Field>
              <Field label="تلفن" htmlFor="phone"><input id="phone" name="phone" defaultValue={g.phone} dir="ltr" className="neu-input" /></Field>
            </div>
            <div className="grid gap-3">
              {socials.map((s, i) => (
                <div key={i} className="grid gap-3 sm:grid-cols-[130px_150px_minmax(0,1fr)]">
                  <select name="social_icon" defaultValue={s.icon} className="neu-input" aria-label="آیکون">
                    {ICON_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <input name="social_label" defaultValue={s.label} placeholder="GitHub" className="neu-input" aria-label="نام" />
                  <input name="social_href" defaultValue={s.href} placeholder="https://" dir="ltr" className="neu-input" aria-label="نشانی" />
                </div>
              ))}
            </div>
          </Card>
        </div>
        <aside className="grid gap-6 xl:sticky xl:top-24">
          <Card title="ذخیره">
            <SubmitButton className="w-full">ذخیره پروفایل</SubmitButton>
          </Card>
          <Card title="تصویر پروفایل">
            <MediaField name="avatar_id" aspect="aspect-square" initial={avatar ? { id: avatar.id, url: mediaUrl(avatar.filename) ?? '' } : null} />
          </Card>
          <Card title="فایل PDF رزومه">
            <MediaField name="resume_media_id" type="document" initial={resume ? { id: resume.id, url: mediaUrl(resume.filename) ?? '', name: resume.original_name } : null} />
            <p className="neu-help mt-3">اگر خالی باشد، دکمه دانلود، نسخه قابل چاپ صفحه رزومه را باز می‌کند.</p>
          </Card>
        </aside>
      </form>
    </>
  );
}
