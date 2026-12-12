import Link from 'next/link';
import { UserPlus, Users } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteUserAction } from '@/lib/actions/admin/users';
import { listUsers } from '@/lib/repo/users';
import { timeAgo, toDigits } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { Notice, PageHeader, Status } from '@/components/admin/ui';

export const metadata = { title: 'کاربران' };

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireUser('users');
  const sp = await searchParams;
  const users = listUsers() as (ReturnType<typeof listUsers>[number] & { post_count?: number })[];
  return (
    <>
      <PageHeader title="کاربران" description="افرادی که به پیشخوان دسترسی دارند." icon={<Users size={20} />} actions={<Link href="/admin/users/new" className="neu-btn-primary"><UserPlus size={17} /> کاربر تازه</Link>} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="neu-card overflow-x-auto p-2" tabIndex={0} role="region" aria-label="جدول">
        <table className="neu-table min-w-[640px]">
          <thead><tr><th>نام</th><th>نقش</th><th className="text-center">نوشته‌ها</th><th>آخرین ورود</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <span className="neu-icon h-10 w-10 shrink-0 font-black text-accent-ink">{u.name.slice(0, 1)}</span>
                    <div className="min-w-0">
                      <Link href={u.id === me.id ? '/admin/account' : `/admin/users/${u.id}`} className="font-extrabold hover:text-accent-ink">{u.name}{u.id === me.id && <span className="ms-2 text-xs font-bold text-muted">(شما)</span>}</Link>
                      <div className="text-xs text-muted" dir="ltr">{u.email}</div>
                    </div>
                  </div>
                </td>
                <td><Status value={u.role} /></td>
                <td className="text-center tabular-nums">{toDigits(u.post_count ?? 0, 'fa')}</td>
                <td className="text-xs text-muted">{u.last_login_at ? timeAgo(u.last_login_at, 'fa') : 'هرگز'}</td>
                <td>
                  <div className="flex justify-end gap-1.5">
                    <Link href={u.id === me.id ? '/admin/account' : `/admin/users/${u.id}`} className="neu-btn-sm">ویرایش</Link>
                    {u.id !== me.id && (
                      <form action={deleteUserAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <SubmitButton variant="default" className="neu-btn-sm text-danger" confirm={`حساب «${u.name}» حذف شود؟ نوشته‌هایش به نام شما منتقل می‌شود.`}>حذف</SubmitButton>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
