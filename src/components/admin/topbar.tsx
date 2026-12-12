import Link from 'next/link';
import { ExternalLink, LogOut, Plus, Search } from 'lucide-react';
import { NavToggle } from './sidebar';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { logout } from '@/lib/actions/auth';
import type { User } from '@/lib/types';
import { STATUS_LABEL } from './ui';

export function Topbar({ user, avatar }: { user: User; avatar: string | null }) {
  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
      <div className="neu flex h-16 items-center gap-3 !rounded-[1.5rem] px-3 sm:px-4">
        <NavToggle />
        <form action="/admin/posts" className="relative hidden max-w-sm flex-1 md:block" role="search">
          <Search size={16} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input name="q" placeholder="جست‌وجو در نوشته‌ها…" className="neu-input !py-2.5 !ps-11" aria-label="جست‌وجو" />
        </form>
        <div className="ms-auto flex items-center gap-2.5">
          <Link href="/admin/posts/new" className="neu-btn-primary neu-btn-sm !py-2.5">
            <Plus size={15} aria-hidden /> <span className="hidden sm:inline">نوشته تازه</span><span className="sr-only sm:hidden">نوشته تازه</span>
          </Link>
          <a href="/" target="_blank" className="neu-btn neu-btn-icon" aria-label="مشاهده سایت" title="مشاهده سایت">
            <ExternalLink size={17} />
          </a>
          <ThemeToggle labels={{ light: 'حالت روشن', dark: 'حالت تاریک' }} />
          <Link href="/admin/account" className="neu-btn !gap-2.5 !px-2 !py-1.5" title="حساب کاربری">
            <span className="neu-inset grid h-8 w-8 place-items-center overflow-hidden rounded-xl text-xs font-black text-accent-ink">
              {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : user.name.slice(0, 1)}
            </span>
            <span className="hidden text-start leading-tight sm:block">
              <span className="block text-[13px] font-extrabold">{user.name}</span>
              <span className="block text-[11px] font-semibold text-muted">{STATUS_LABEL[user.role]}</span>
            </span>
          </Link>
          <form action={logout}>
            <button className="neu-btn neu-btn-icon" aria-label="خروج" title="خروج">
              <LogOut size={17} />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
