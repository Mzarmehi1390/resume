import { Activity } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { listAudit } from '@/lib/repo/audit';
import { formatDateTime } from '@/lib/utils';
import { AdminPagination, Empty, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'گزارش فعالیت' };

const VERB: Record<string, string> = {
  create: 'ایجاد', update: 'ویرایش', delete: 'حذف', login: 'ورود', logout: 'خروج', failed: 'ورود ناموفق', setup: 'نصب', upload: 'بارگذاری',
  duplicate: 'رونوشت', revision_restore: 'بازیابی نسخه', password: 'تغییر گذرواژه', import: 'درون‌ریزی', backup: 'پشتیبان‌گیری', reply: 'پاسخ',
  approve: 'تأیید', spam: 'جفنگ', trash: 'زباله‌دان', rate_limited: 'مسدودی موقت', save: 'ذخیره', edit: 'ویرایش',
};
const SUBJECT: Record<string, string> = {
  post: 'نوشته', page: 'برگه', auth: 'حساب', media: 'رسانه', comment: 'دیدگاه', message: 'پیام', project: 'پروژه', experience: 'سابقه', skill: 'مهارت',
  service: 'خدمت', testimonial: 'توصیه‌نامه', profile: 'پروفایل', appearance: 'نما', menu: 'منو', settings: 'تنظیمات', user: 'کاربر', account: 'حساب', tools: 'ابزار', term: 'طبقه‌بندی',
};

function describe(action: string) {
  const [subj = '', verb = ''] = action.split('.');
  const v = verb.replace(/^bulk_/, '');
  return `${VERB[v] ?? v} ${SUBJECT[subj] ?? subj}${verb.startsWith('bulk_') ? ' (گروهی)' : ''}`;
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('users');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const per = 40;
  const { rows, total } = listAudit(per, (page - 1) * per);
  return (
    <>
      <PageHeader title="گزارش فعالیت" description="هر تغییر مهم در پیشخوان اینجا ثبت می‌شود." icon={<Activity size={20} />} />
      {rows.length === 0 ? (
        <Empty title="فعالیتی ثبت نشده" />
      ) : (
        <div className="neu-card overflow-x-auto p-2" tabIndex={0} role="region" aria-label="جدول">
          <table className="neu-table min-w-[620px]">
            <thead><tr><th>زمان</th><th>کاربر</th><th>رویداد</th><th>هدف</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-xs text-muted">{formatDateTime(r.created_at, 'fa')}</td>
                  <td className="text-sm font-bold">{r.user_name ?? '—'}</td>
                  <td className={`text-sm ${/failed|rate_limited|delete/.test(r.action) ? 'text-danger' : ''}`}>{describe(r.action)}</td>
                  <td className="max-w-[280px] truncate font-mono text-xs text-muted" dir="ltr" title={r.meta}>{r.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPagination page={page} pages={Math.max(1, Math.ceil(total / per))} href={(n) => `/admin/activity?page=${n}`} />
    </>
  );
}
