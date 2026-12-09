import { redirect } from 'next/navigation';

import { LoginView } from '@/components/views/login-view';
import { currentUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const user = await currentUser();
  if (user) redirect('/admin');

  return <LoginView locale="fa" error={searchParams.error} />;
}
