import { Suspense } from 'react';
import { Sidebar } from '@/components/admin/sidebar';
import { Topbar } from '@/components/admin/topbar';
import { requireUser, roleCaps, can } from '@/lib/auth';
import { commentCounts } from '@/lib/repo/comments';
import { messageCounts } from '@/lib/repo/messages';
import { getGeneral } from '@/lib/repo/settings';
import { getMedia } from '@/lib/repo/media';
import { mediaUrl } from '@/lib/utils';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const counts = {
    comments: can(user, 'comments') ? commentCounts().pending : 0,
    messages: can(user, 'messages') ? messageCounts().new : 0,
  };
  const avatar = user.avatar_id ? mediaUrl(getMedia(user.avatar_id)?.filename) : null;
  return (
    <div className="flex min-h-screen">
      <Suspense>
        <Sidebar caps={[...roleCaps[user.role]]} counts={counts} siteName={getGeneral('fa').siteName} />
      </Suspense>
      <div className="min-w-0 flex-1">
        <Topbar user={user} avatar={avatar} />
        <main className="overflow-x-clip px-3 pb-16 pt-8 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
