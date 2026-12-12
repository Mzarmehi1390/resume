import type { User } from '@/lib/types';
import { SubmitButton } from './client';
import { MediaField } from './media-picker';
import { Field } from './ui';

export const ROLE_HELP: Record<string, string> = {
  admin: 'دسترسی کامل: کاربران، تنظیمات، ابزارها و همه محتوا.',
  editor: 'مدیریت همه نوشته‌ها، برگه‌ها، رسانه، دیدگاه‌ها، پیام‌ها و رزومه.',
  author: 'نوشتن و ویرایش نوشته‌های خود؛ انتشار پس از بررسی ویرایشگر.',
};

export function UserFields({ u, avatar, withRole = true, passwordLabel }: { u?: User; avatar?: { id: number; url: string } | null; withRole?: boolean; passwordLabel: string }) {
  return (
    <div className={u ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]" : "grid gap-6"}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="نام نمایشی" htmlFor="name"><input id="name" name="name" defaultValue={u?.name} required className="neu-input" /></Field>
        <Field label="ایمیل" htmlFor="email"><input id="email" name="email" type="email" defaultValue={u?.email} required dir="ltr" className="neu-input" /></Field>
        {withRole && (
          <Field label="نقش" htmlFor="role" className="sm:col-span-2">
            <div className="grid gap-3 sm:grid-cols-3">
              {(['admin', 'editor', 'author'] as const).map((r) => (
                <label key={r} className="cursor-pointer">
                  <input type="radio" name="role" value={r} defaultChecked={(u?.role ?? 'author') === r} className="peer sr-only" />
                  <span className="neu-sm block h-full rounded-2xl p-4 transition peer-checked:neu-inset peer-checked:[&>b]:text-accent-ink">
                    <b className="block text-sm">{r === 'admin' ? 'مدیر کل' : r === 'editor' ? 'ویرایشگر' : 'نویسنده'}</b>
                    <span className="mt-1 block text-xs leading-5 text-muted">{ROLE_HELP[r]}</span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
        )}
        <Field label="زندگی‌نامه کوتاه" htmlFor="bio" className="sm:col-span-2" help="زیر نوشته‌های این کاربر نمایش داده می‌شود."><textarea id="bio" name="bio" defaultValue={u?.bio} rows={3} className="neu-input" /></Field>
        {passwordLabel && <Field label={passwordLabel} htmlFor="password" className="sm:col-span-2"><input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required={!u} dir="ltr" className="neu-input" /></Field>}
        <div className="sm:col-span-2"><SubmitButton>{u ? 'ذخیره' : 'افزودن کاربر'}</SubmitButton></div>
      </div>
      {u && <MediaField name="avatar_id" label="تصویر" aspect="aspect-square" initial={avatar ?? null} />}
    </div>
  );
}
