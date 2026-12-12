import { notFound, redirect } from 'next/navigation';
import { UserCog } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { updateUserAction } from '@/lib/actions/admin/users';
import { getMedia } from '@/lib/repo/media';
import { getUser } from '@/lib/repo/users';
import { mediaUrl } from '@/lib/utils';
import { UserFields } from '@/components/admin/user-form';
import { Card, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'ویرایش کاربر' };

export default async function EditUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireUser('users');
  const u = getUser(Number((await params).id));
  if (!u) notFound();
  if (u.id === me.id) redirect('/admin/account');
  const sp = await searchParams;
  const a = u.avatar_id ? getMedia(u.avatar_id) : undefined;
  return (
    <>
      <PageHeader title={`ویرایش ${u.name}`} icon={<UserCog size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <Card>
        <form action={updateUserAction} key={u.email + u.role}>
          <input type="hidden" name="id" value={u.id} />
          <UserFields u={u} avatar={a ? { id: a.id, url: mediaUrl(a.filename) ?? '' } : null} passwordLabel="گذرواژه تازه (خالی = بدون تغییر؛ با تغییر، کاربر از همه دستگاه‌ها خارج می‌شود)" />
        </form>
      </Card>
    </>
  );
}
