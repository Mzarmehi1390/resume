'use client';
import { useActionState } from 'react';
import { AlertTriangle, Loader2, LogIn, Rocket } from 'lucide-react';
import { login, setup, type AuthState } from '@/lib/actions/auth';

function Err({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <p role="alert" className="neu-inset flex items-center gap-2 rounded-2xl p-3.5 text-sm font-bold text-danger">
      <AlertTriangle size={16} /> {msg}
    </p>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="next" value={next ?? ''} />
      <Err msg={state.error} />
      <div>
        <label htmlFor="email" className="neu-label">ایمیل</label>
        <input id="email" name="email" type="email" dir="ltr" autoComplete="username" required className="neu-input" autoFocus />
      </div>
      <div>
        <label htmlFor="password" className="neu-label">گذرواژه</label>
        <input id="password" name="password" type="password" dir="ltr" autoComplete="current-password" required className="neu-input" />
      </div>
      <label className="flex cursor-pointer items-center gap-3 text-sm font-bold text-muted">
        <input type="checkbox" name="remember" className="neu-check" /> مرا به خاطر بسپار (۳۰ روز)
      </label>
      <button type="submit" className="neu-btn-primary !py-3.5" disabled={pending}>
        {pending ? <Loader2 size={17} className="animate-spin" /> : <LogIn size={17} />} ورود به پیشخوان
      </button>
    </form>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(setup, {});
  return (
    <form action={action} className="grid gap-5">
      <Err msg={state.error} />
      <div>
        <label htmlFor="name" className="neu-label">نام نمایشی</label>
        <input id="name" name="name" required className="neu-input" autoFocus />
      </div>
      <div>
        <label htmlFor="email" className="neu-label">ایمیل مدیر</label>
        <input id="email" name="email" type="email" dir="ltr" required className="neu-input" />
      </div>
      <div>
        <label htmlFor="password" className="neu-label">گذرواژه (حداقل ۸ نویسه)</label>
        <input id="password" name="password" type="password" dir="ltr" minLength={8} required className="neu-input" autoComplete="new-password" />
      </div>
      <button type="submit" className="neu-btn-primary !py-3.5" disabled={pending}>
        {pending ? <Loader2 size={17} className="animate-spin" /> : <Rocket size={17} />} نصب و ورود
      </button>
    </form>
  );
}
