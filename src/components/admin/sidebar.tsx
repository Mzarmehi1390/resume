'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard, FileText, FilePlus2, FolderTree, Tags, Image, Files, MessageSquare, Mail, FolderKanban, Briefcase,
  Gauge, Wrench, Quote, UserRound, Menu as MenuIcon, Palette, Users, Settings, HardDrive, Activity, X, PanelRightClose,
} from 'lucide-react';
import { cn, toDigits } from '@/lib/utils';
import type { Capability } from '@/lib/auth';

type Item = { href: string; label: string; icon: React.ElementType; cap?: Capability; badge?: number; match?: string };
type Group = { title?: string; items: Item[] };

export function Sidebar({ caps, counts, siteName }: { caps: Capability[]; counts: { comments: number; messages: number }; siteName: string }) {
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const h = () => setOpen((o) => !o);
    window.addEventListener('admin:toggle-nav', h);
    return () => window.removeEventListener('admin:toggle-nav', h);
  }, []);

  const groups: Group[] = [
    { items: [{ href: '/admin', label: 'پیشخوان', icon: LayoutDashboard }] },
    {
      title: 'محتوا',
      items: [
        { href: '/admin/posts', label: 'نوشته‌ها', icon: FileText, cap: 'posts:own' },
        { href: '/admin/posts/new', label: 'افزودن نوشته', icon: FilePlus2, cap: 'posts:own' },
        { href: '/admin/terms?tax=category', label: 'دسته‌بندی‌ها', icon: FolderTree, cap: 'posts:all', match: 'category' },
        { href: '/admin/terms?tax=tag', label: 'برچسب‌ها', icon: Tags, cap: 'posts:all', match: 'tag' },
        { href: '/admin/pages', label: 'برگه‌ها', icon: Files, cap: 'pages' },
        { href: '/admin/media', label: 'کتابخانه رسانه', icon: Image, cap: 'media' },
        { href: '/admin/comments', label: 'دیدگاه‌ها', icon: MessageSquare, cap: 'comments', badge: counts.comments },
        { href: '/admin/messages', label: 'صندوق پیام‌ها', icon: Mail, cap: 'messages', badge: counts.messages },
      ],
    },
    {
      title: 'رزومه و پورتفولیو',
      items: [
        { href: '/admin/profile', label: 'پروفایل و رزومه', icon: UserRound, cap: 'portfolio' },
        { href: '/admin/projects', label: 'پروژه‌ها', icon: FolderKanban, cap: 'portfolio' },
        { href: '/admin/experience', label: 'تجربه و تحصیلات', icon: Briefcase, cap: 'portfolio' },
        { href: '/admin/skills', label: 'مهارت‌ها', icon: Gauge, cap: 'portfolio' },
        { href: '/admin/services', label: 'خدمات', icon: Wrench, cap: 'portfolio' },
        { href: '/admin/testimonials', label: 'نظرات همکاران', icon: Quote, cap: 'portfolio' },
      ],
    },
    {
      title: 'نمایش و سیستم',
      items: [
        { href: '/admin/appearance', label: 'پوسته و بخش‌ها', icon: Palette, cap: 'appearance' },
        { href: '/admin/menus', label: 'فهرست‌ها', icon: MenuIcon, cap: 'appearance' },
        { href: '/admin/users', label: 'کاربران', icon: Users, cap: 'users' },
        { href: '/admin/settings', label: 'تنظیمات', icon: Settings, cap: 'settings' },
        { href: '/admin/tools', label: 'ابزارها و پشتیبان', icon: HardDrive, cap: 'tools' },
        { href: '/admin/activity', label: 'گزارش فعالیت', icon: Activity, cap: 'tools' },
      ],
    },
  ];

  const isActive = (it: Item) => {
    const base = it.href.split('?')[0]!;
    if (it.match) return path === base && sp.get('tax') === it.match;
    if (base === '/admin') return path === '/admin';
    if (base === '/admin/posts') return path === '/admin/posts' || /^\/admin\/posts\/\d+/.test(path);
    return path === base || path.startsWith(`${base}/`);
  };

  return (
    <>
      <div className={cn('fixed inset-0 z-40 bg-canvas/60 backdrop-blur-sm transition-opacity lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={() => setOpen(false)} />
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-50 w-[17rem] p-3 transition-transform duration-500 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0',
          open ? 'translate-x-0' : 'translate-x-[110%] lg:translate-x-0',
        )}
        aria-label="منوی مدیریت"
      >
        <div className="neu flex h-full flex-col overflow-hidden !rounded-[1.75rem]">
          <div className="flex items-center gap-3 p-5 pb-4">
            <span className="neu-icon h-11 w-11 text-sm font-black">CMS</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{siteName}</p>
              <p className="text-xs text-muted">پیشخوان مدیریت</p>
            </div>
            <button type="button" className="neu-btn neu-btn-icon neu-btn-sm lg:hidden" onClick={() => setOpen(false)} aria-label="بستن منو">
              <X size={16} />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-3 pb-6">
            {groups.map((g, gi) => {
              const items = g.items.filter((i) => !i.cap || caps.includes(i.cap));
              if (!items.length) return null;
              return (
                <div key={gi} className="mt-3">
                  {g.title && <p className="mb-2 mt-4 px-3 text-[11px] font-extrabold text-subtle">{g.title}</p>}
                  <ul className="grid gap-1">
                    {items.map((it) => {
                      const active = isActive(it);
                      const I = it.icon;
                      return (
                        <li key={it.href}>
                          <Link
                            href={it.href}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13.5px] font-bold text-muted transition-all hover:text-ink',
                              active && 'neu-inset text-accent-ink',
                            )}
                          >
                            <I size={18} strokeWidth={1.9} />
                            <span className="flex-1">{it.label}</span>
                            {!!it.badge && (
                              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-black text-white">
                                {toDigits(it.badge, 'fa')}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
}

export function NavToggle() {
  return (
    <button type="button" className="neu-btn neu-btn-icon lg:hidden" aria-label="باز کردن منو" onClick={() => window.dispatchEvent(new Event('admin:toggle-nav'))}>
      <PanelRightClose size={18} />
    </button>
  );
}
