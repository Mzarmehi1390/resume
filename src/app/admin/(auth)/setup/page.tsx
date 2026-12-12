import { redirect } from 'next/navigation';
import { SetupForm } from '@/components/admin/auth-forms';
import { countUsers } from '@/lib/repo/users';
import { ensureEnvAdmin } from '@/lib/bootstrap';

export default function Setup() {
  ensureEnvAdmin();
  if (countUsers() > 0) redirect('/admin/login');
  return (
    <div className="neu-lg p-8 sm:p-10">
      <div className="mb-8 text-center">
        <span className="neu-icon mx-auto h-16 w-16 text-lg font-black">CMS</span>
        <h1 className="mt-5 text-2xl">خوش آمدید</h1>
        <p className="mt-2 text-sm leading-7 text-muted">برای شروع، حساب مدیر کل سایت را بسازید. این صفحه فقط یک بار نمایش داده می‌شود.</p>
      </div>
      <SetupForm />
    </div>
  );
}
