import { DatabaseBackup, Download, FileJson, Upload, Wrench } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { backupAction, deleteBackupAction, importAction } from '@/lib/actions/admin/tools';
import { listBackups } from '@/lib/repo/tools';
import { formatBytes, formatDateTime } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { Card, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'ابزارها' };

export default async function Tools({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('tools');
  const sp = await searchParams;
  const backups = listBackups();
  return (
    <>
      <PageHeader title="ابزارها" description="برون‌بری، درون‌ریزی و پشتیبان‌گیری." icon={<Wrench size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title={<span className="flex items-center gap-2"><FileJson size={18} /> برون‌بری محتوا</span>}>
          <p className="mb-5 text-sm leading-7 text-muted">همه نوشته‌ها، برگه‌ها، دسته‌ها، پروژه‌ها، سوابق، مهارت‌ها، خدمات، توصیه‌نامه‌ها، منوها و تنظیمات در یک فایل JSON. (کاربران و فایل‌های رسانه شامل نمی‌شوند.)</p>
          <div className="flex flex-wrap gap-3">
            <a href="/api/admin/export?kind=content" className="neu-btn-primary"><Download size={16} /> دریافت JSON</a>
            <a href="/api/admin/export?kind=messages" className="neu-btn"><Download size={16} /> پیام‌ها (CSV)</a>
          </div>
        </Card>
        <Card title={<span className="flex items-center gap-2"><Upload size={18} /> درون‌ریزی محتوا</span>}>
          <p className="mb-5 text-sm leading-7 text-muted">فایلی که از همین بخش برون‌بری شده را بارگذاری کنید. <b className="text-danger">محتوای فعلی جایگزین می‌شود</b>؛ پیش از آن یک نسخه پشتیبان بگیرید.</p>
          <form action={importAction} className="flex flex-wrap items-center gap-3">
            <input type="file" name="file" accept="application/json,.json" required aria-label="فایل JSON برای درون‌ریزی" className="neu-input !w-auto flex-1 text-sm file:me-3 file:rounded-xl file:border-0 file:bg-accent/15 file:px-3 file:py-1.5 file:font-bold file:text-accent-ink" />
            <SubmitButton confirm="محتوای فعلی سایت با فایل جایگزین شود؟">درون‌ریزی</SubmitButton>
          </form>
        </Card>
        <Card className="lg:col-span-2" title={<span className="flex items-center gap-2"><DatabaseBackup size={18} /> نسخه پشتیبان پایگاه داده</span>} actions={<form action={backupAction}><SubmitButton className="neu-btn-sm">ساخت پشتیبان تازه</SubmitButton></form>}>
          <p className="mb-5 text-sm text-muted">یک کپی کامل و امن از پایگاه داده SQLite (شامل کاربران). ده نسخه آخر نگه داشته می‌شود.</p>
          {backups.length === 0 ? (
            <p className="neu-inset rounded-2xl p-5 text-center text-sm text-muted">هنوز نسخه پشتیبانی ساخته نشده.</p>
          ) : (
            <ul className="grid gap-2.5">
              {backups.map((b) => (
                <li key={b.name} className="neu-inset-sm flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm">
                  <span className="font-mono text-xs" dir="ltr">{b.name}</span>
                  <span className="text-muted">{formatBytes(b.size)}</span>
                  <span className="text-xs text-subtle">{formatDateTime(b.mtime.toISOString(), 'fa')}</span>
                  <span className="ms-auto flex gap-1.5">
                    <a href={`/api/admin/backup?name=${encodeURIComponent(b.name)}`} className="neu-btn-sm"><Download size={14} /> دریافت</a>
                    <form action={deleteBackupAction}>
                      <input type="hidden" name="name" value={b.name} />
                      <SubmitButton variant="default" className="neu-btn-sm text-danger" confirm="این نسخه حذف شود؟">حذف</SubmitButton>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
