import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Inbox } from 'lucide-react';
import { cn, toDigits } from '@/lib/utils';

export function PageHeader({ title, description, actions, icon }: { title: string; description?: string; actions?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        {icon && <span className="neu-icon h-12 w-12">{icon}</span>}
        <div>
          <h1 className="text-2xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className, inset }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; inset?: boolean }) {
  return (
    <section className={cn(inset ? 'neu-inset rounded-neu p-5' : 'neu p-5 sm:p-6', className)}>
      {(title || actions) && (
        <header className="mb-5 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-extrabold">{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

const NOTICES: Record<string, string> = {
  saved: 'تغییرات با موفقیت ذخیره شد.',
  created: 'با موفقیت ایجاد شد.',
  published: 'منتشر شد.',
  scheduled: 'برای انتشار زمان‌بندی شد.',
  drafted: 'پیش‌نویس ذخیره شد.',
  deleted: 'حذف شد.',
  trashed: 'به زباله‌دان منتقل شد.',
  restored: 'بازیابی شد.',
  updated: 'به‌روزرسانی شد.',
  uploaded: 'بارگذاری انجام شد.',
  password: 'گذرواژه تغییر کرد.',
  sessions: 'سایر نشست‌ها خارج شدند.',
  imported: 'درون‌ریزی با موفقیت انجام شد.',
  backup: 'نسخه پشتیبان ساخته شد.',
  duplicated: 'یک نسخه پیش‌نویس از آن ساخته شد.',
  approved: 'دیدگاه تأیید شد.',
  bulk: 'عملیات گروهی انجام شد.',
};
const ERRORS: Record<string, string> = {
  forbidden: 'شما اجازه دسترسی به این بخش را ندارید.',
  invalid: 'برخی فیلدها معتبر نیستند. لطفاً دوباره بررسی کنید.',
  slug: 'این نامک (slug) قبلاً استفاده شده است.',
  email: 'این ایمیل قبلاً ثبت شده است.',
  password: 'گذرواژه فعلی درست نیست یا گذرواژه جدید کوتاه است (حداقل ۸ نویسه).',
  lastadmin: 'دست‌کم یک مدیر کل باید باقی بماند.',
  self: 'نمی‌توانید حساب خودتان را حذف کنید.',
  notfound: 'مورد درخواستی پیدا نشد.',
  upload: 'بارگذاری انجام نشد. فقط تصویر (JPG، PNG، WebP، GIF، AVIF) یا PDF تا ۱۰ مگابایت مجاز است.',
  import: 'فایل درون‌ریزی معتبر نیست.',
  current: 'گذرواژه فعلی درست نیست.',
};

export function Notice({ notice, error }: { notice?: string; error?: string }) {
  if (error)
    return (
      <div role="alert" className="neu-inset animate-fade-up mb-6 flex items-center gap-3 rounded-2xl p-4 text-sm font-bold text-danger">
        <AlertTriangle size={18} /> {ERRORS[error] ?? 'خطایی رخ داد.'}
      </div>
    );
  if (notice)
    return (
      <div role="status" className="neu-inset animate-fade-up mb-6 flex items-center gap-3 rounded-2xl p-4 text-sm font-bold text-success">
        <CheckCircle2 size={18} /> {NOTICES[notice] ?? 'انجام شد.'}
      </div>
    );
  return null;
}

export function Tabs({ items, active }: { items: { key: string; label: string; href: string; count?: number }[]; active: string }) {
  return (
    <nav className="neu-inset mb-6 flex w-fit max-w-full flex-wrap gap-1.5 rounded-2xl p-1.5" aria-label="فیلتر">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={active === i.key ? 'page' : undefined}
          className={cn(
            'flex items-center gap-2 rounded-xl px-3.5 py-2 text-[13px] font-bold text-muted transition hover:text-ink',
            active === i.key && 'neu-sm text-accent-ink',
          )}
        >
          {i.label}
          {i.count !== undefined && <span className="text-xs opacity-75">{toDigits(i.count, 'fa')}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function AdminPagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  const list = Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2);
  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="صفحه‌بندی">
      {list.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && list[i - 1]! < p - 1 && <span className="text-muted">…</span>}
          <Link href={href(p)} aria-current={p === page ? 'page' : undefined} className="neu-btn neu-btn-sm neu-btn-icon">
            {toDigits(p, 'fa')}
          </Link>
        </span>
      ))}
    </nav>
  );
}

export function Empty({ title, children, icon }: { title: string; children?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="neu-inset grid place-items-center rounded-neu px-6 py-16 text-center">
      <span className="neu-icon h-16 w-16">{icon ?? <Inbox size={26} />}</span>
      <p className="mt-5 text-lg font-extrabold">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, help, children, className }: { label: string; htmlFor?: string; help?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="neu-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {help && <p className="neu-help">{help}</p>}
    </div>
  );
}

export function Toggle({ name, label, defaultChecked, help }: { name: string; label: string; defaultChecked?: boolean; help?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-bold">{label}</span>
        {help && <span className="mt-0.5 block text-xs text-muted">{help}</span>}
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="neu-switch" />
    </label>
  );
}

const statusStyle: Record<string, string> = {
  published: 'bg-success/15 text-success',
  approved: 'bg-success/15 text-success',
  draft: 'bg-subtle/20 text-muted',
  pending: 'bg-warning/15 text-warning',
  scheduled: 'bg-accent/15 text-accent-ink',
  trash: 'bg-danger/15 text-danger',
  spam: 'bg-danger/15 text-danger',
  new: 'bg-accent/15 text-accent-ink',
  read: 'bg-subtle/20 text-muted',
  archived: 'bg-subtle/20 text-muted',
  admin: 'bg-accent/15 text-accent-ink',
  editor: 'bg-success/15 text-success',
  author: 'bg-warning/15 text-warning',
};
export const STATUS_LABEL: Record<string, string> = {
  published: 'منتشرشده', draft: 'پیش‌نویس', pending: 'در انتظار بازبینی', scheduled: 'زمان‌بندی‌شده', trash: 'زباله‌دان',
  approved: 'تأییدشده', spam: 'جفنگ', new: 'جدید', read: 'خوانده‌شده', archived: 'بایگانی',
  admin: 'مدیر کل', editor: 'ویرایشگر', author: 'نویسنده',
};
export function Status({ value }: { value: string }) {
  return <span className={cn('neu-badge', statusStyle[value])}>{STATUS_LABEL[value] ?? value}</span>;
}

export function LocaleBadge({ locale }: { locale: string }) {
  return <span className="neu-chip-inset !px-2 !py-0 !text-[10px]">{locale === 'fa' ? 'فا' : 'EN'}</span>;
}

export function LocaleTabs({ active, base }: { active: string; base: string }) {
  const sep = base.includes('?') ? '&' : '?';
  return (
    <Tabs
      active={active}
      items={[
        { key: 'fa', label: 'فارسی', href: `${base}${sep}locale=fa` },
        { key: 'en', label: 'English', href: `${base}${sep}locale=en` },
      ]}
    />
  );
}
