import { KeyRound, Laptop, UserRound } from 'lucide-react';
import { createHash } from 'node:crypto';
import { currentToken, listSessions, requireUser } from '@/lib/auth';
import { changePasswordAction, signOutOthersAction, updateAccountAction } from '@/lib/actions/admin/users';
import { getMedia } from '@/lib/repo/media';
import { formatDateTime, mediaUrl } from '@/lib/utils';
import { SubmitButton } from '@/components/admin/client';
import { UserFields } from '@/components/admin/user-form';
import { Card, Field, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'حساب من' };

function device(ua: string) {
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'نامشخص';
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return `${br} ${os}`.trim();
}

export default async function Account({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const a = me.avatar_id ? getMedia(me.avatar_id) : undefined;
  const token = await currentToken();
  const mine = token ? createHash('sha256').update(token).digest('hex') : '';
  const sessions = listSessions(me.id);
  return (
    <>
      <PageHeader title="حساب من" description={`نقش شما: ${me.role === 'admin' ? 'مدیر کل' : me.role === 'editor' ? 'ویرایشگر' : 'نویسنده'}`} icon={<UserRound size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-6">
        <Card title="مشخصات">
          <form action={updateAccountAction} key={me.email + me.name}>
            <UserFields u={me} withRole={false} avatar={a ? { id: a.id, url: mediaUrl(a.filename) ?? '' } : null} passwordLabel="" />
          </form>
        </Card>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card title={<span className="flex items-center gap-2"><KeyRound size={18} /> تغییر گذرواژه</span>}>
            <form action={changePasswordAction} className="grid gap-4">
              <Field label="گذرواژه فعلی" htmlFor="current"><input id="current" name="current" type="password" required autoComplete="current-password" dir="ltr" className="neu-input" /></Field>
              <Field label="گذرواژه تازه" htmlFor="np"><input id="np" name="password" type="password" minLength={8} required autoComplete="new-password" dir="ltr" className="neu-input" /></Field>
              <Field label="تکرار گذرواژه تازه" htmlFor="cp"><input id="cp" name="confirm" type="password" minLength={8} required autoComplete="new-password" dir="ltr" className="neu-input" /></Field>
              <SubmitButton>تغییر گذرواژه</SubmitButton>
            </form>
          </Card>
          <Card title={<span className="flex items-center gap-2"><Laptop size={18} /> نشست‌های فعال</span>}>
            <ul className="grid gap-3">
              {sessions.map((s) => (
                <li key={s.token_hash} className="neu-inset-sm flex items-center gap-3 rounded-2xl px-4 py-3 text-sm">
                  <span className="font-bold" dir="ltr">{device(s.user_agent)}</span>
                  {s.token_hash === mine && <span className="neu-badge bg-accent/15 text-accent-ink">این دستگاه</span>}
                  <span className="ms-auto text-xs text-muted">{formatDateTime(s.created_at, 'fa')}</span>
                </li>
              ))}
            </ul>
            {sessions.length > 1 && (
              <form action={signOutOthersAction} className="mt-4">
                <SubmitButton variant="default" confirm="از همه دستگاه‌های دیگر خارج شوید؟">خروج از سایر دستگاه‌ها</SubmitButton>
              </form>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
