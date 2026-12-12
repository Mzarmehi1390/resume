import { UserPlus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { createUserAction } from '@/lib/actions/admin/users';
import { UserFields } from '@/components/admin/user-form';
import { Card, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'کاربر تازه' };

export default async function NewUser({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('users');
  const sp = await searchParams;
  return (
    <>
      <PageHeader title="افزودن کاربر" icon={<UserPlus size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <Card><form action={createUserAction}><UserFields passwordLabel="گذرواژه (حداقل ۸ نویسه)" /></form></Card>
    </>
  );
}
