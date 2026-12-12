import Link from 'next/link';
import { Folder, Pencil, Tag } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteTermAction, saveTermAction } from '@/lib/actions/admin/content';
import { href } from '@/lib/i18n';
import { getTerm, listTerms } from '@/lib/repo/terms';
import { toDigits } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { Card, Empty, Field, LocaleBadge, Notice, PageHeader, Tabs } from '@/components/admin/ui';

export const metadata = { title: 'دسته‌ها و برچسب‌ها' };

export default async function Terms({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('posts:all');
  const sp = await searchParams;
  const tax = sp.tax === 'tag' ? 'tag' : 'category';
  const label = tax === 'tag' ? 'برچسب' : 'دسته';
  const editing = sp.edit ? getTerm(Number(sp.edit)) : undefined;
  const terms = listTerms(tax, 'all');
  return (
    <>
      <PageHeader title={tax === 'tag' ? 'برچسب‌ها' : 'دسته‌ها'} description="طبقه‌بندی نوشته‌ها برای هر زبان جداگانه." icon={tax === 'tag' ? <Tag size={20} /> : <Folder size={20} />} />
      <Tabs active={tax} items={[{ key: 'category', label: 'دسته‌ها', href: '/admin/terms?tax=category' }, { key: 'tag', label: 'برچسب‌ها', href: '/admin/terms?tax=tag' }]} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Card title={editing ? `ویرایش ${label}` : `افزودن ${label} تازه`}>
          <form action={saveTermAction} className="grid gap-4" key={editing?.id ?? 'new'}>
            <input type="hidden" name="taxonomy" value={tax} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <Field label="نام" htmlFor="name"><input id="name" name="name" defaultValue={editing?.name} required className="neu-input" /></Field>
            <Field label="نامک" htmlFor="slug" help="خالی بگذارید تا از روی نام ساخته شود."><input id="slug" name="slug" defaultValue={editing?.slug} dir="ltr" className="neu-input" /></Field>
            <Field label="زبان" htmlFor="locale">
              <select id="locale" name="locale" defaultValue={editing?.locale ?? 'fa'} className="neu-input">
                <option value="fa">فارسی</option>
                <option value="en">English</option>
              </select>
            </Field>
            <Field label="توضیح" htmlFor="description"><textarea id="description" name="description" defaultValue={editing?.description} rows={3} className="neu-input" /></Field>
            <div className="flex gap-3">
              <SubmitButton className="flex-1">{editing ? 'ذخیره' : `افزودن ${label}`}</SubmitButton>
              {editing && <Link href={`/admin/terms?tax=${tax}`} className="neu-btn">انصراف</Link>}
            </div>
          </form>
        </Card>
        {terms.length === 0 ? (
          <Empty title={`${label}ای وجود ندارد`} />
        ) : (
          <div className="neu-card overflow-x-auto p-2" tabIndex={0} role="region" aria-label="جدول">
            <table className="neu-table min-w-[560px]">
              <thead>
                <tr><th>نام</th><th>نامک</th><th className="text-center">تعداد</th><th className="w-40" /></tr>
              </thead>
              <tbody>
                {terms.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="flex items-center gap-2"><span className="font-bold">{t.name}</span><LocaleBadge locale={t.locale} /></div>
                      {t.description && <p className="mt-1 line-clamp-1 text-xs text-muted">{t.description}</p>}
                    </td>
                    <td className="font-mono text-xs text-muted" dir="ltr">{t.slug}</td>
                    <td className="text-center">
                      <Link href={`/admin/posts?cat=${t.id}`} className="font-bold tabular-nums hover:text-accent-ink">{toDigits(t.count ?? 0, 'fa')}</Link>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Link href={`/admin/terms?tax=${tax}&edit=${t.id}`} className="neu-btn-sm neu-btn-icon" aria-label="ویرایش"><Pencil size={14} /></Link>
                        <Link href={href(t.locale, `/${tax}/${t.slug}`)} target="_blank" className="neu-btn-sm">نمایش</Link>
                        <form action={deleteTermAction}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="taxonomy" value={tax} />
                          <SubmitButton variant="default" className="neu-btn-sm text-danger" confirm={`«${t.name}» حذف شود؟ نوشته‌ها حذف نمی‌شوند.`}>حذف</SubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
