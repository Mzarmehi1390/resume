import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/auth-forms';
import { currentUser } from '@/lib/auth';
import { countUsers } from '@/lib/repo/users';
import { getGeneral } from '@/lib/repo/settings';
import { ensureEnvAdmin } from '@/lib/bootstrap';

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  ensureEnvAdmin();
  if (countUsers() === 0) redirect('/admin/setup');
  if (await currentUser()) redirect('/admin');
  const { next } = await searchParams;
  return (
    <div className="neu-lg p-8 sm:p-10">
      <div className="mb-8 text-center">
        <span className="neu-icon mx-auto h-16 w-16 text-lg font-black">CMS</span>
        <h1 className="mt-5 text-2xl">ورود به پیشخوان</h1>
        <p className="mt-2 text-sm text-muted">{getGeneral('fa').siteName}</p>
      </div>
      <LoginForm next={next} />
      <p className="mt-8 text-center text-sm">
        <Link href="/" className="font-bold text-muted hover:text-accent-ink">← بازگشت به سایت</Link>
      </p>
    </div>
  );
}
