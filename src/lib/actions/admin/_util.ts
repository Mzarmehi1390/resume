import 'server-only';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

export function go(path: string, params: Record<string, string | number | undefined> = {}): never {
  const [raw, existing] = path.split('?');
  // Only internal admin paths: blocks //host, backslashes and control characters in redirects.
  const base = /^\/admin(?:\/|$|\?|#)/.test(raw ?? '') && !/[\\\u0000-\u001f]/.test(raw ?? '') ? raw! : '/admin';
  const sp = new URLSearchParams(existing);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) sp.set(k, String(v));
  const q = sp.toString();
  redirect(q ? `${base}?${q}` : base!);
}

export const str = (f: FormData, k: string, max = 500) => String(f.get(k) ?? '').trim().slice(0, max);
export const num = (f: FormData, k: string, d = 0) => {
  const n = Number(f.get(k));
  return Number.isFinite(n) ? n : d;
};
export const optId = (f: FormData, k: string) => {
  const n = Number(f.get(k));
  return Number.isInteger(n) && n > 0 ? n : null;
};
export const bool = (f: FormData, k: string) => f.get(k) === 'on' || f.get(k) === '1' || f.get(k) === 'true';
export const ids = (f: FormData, k = 'ids') => f.getAll(k).map(Number).filter((n) => Number.isInteger(n) && n > 0);
export const list = (f: FormData, k: string) =>
  str(f, k, 2000)
    .split(/[,،\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
export const locale = (f: FormData) => (f.get('locale') === 'en' ? 'en' : 'fa') as 'fa' | 'en';

/** Content changed: refresh every public page. */
export const refreshSite = () => revalidatePath('/', 'layout');
