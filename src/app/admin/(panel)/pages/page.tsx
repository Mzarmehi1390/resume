import { PostListScreen, type SP } from '@/components/admin/post-screens';

export const metadata = { title: 'برگه‌ها' };

export default function Page({ searchParams }: { searchParams: SP }) {
  return <PostListScreen type="page" searchParams={searchParams} />;
}
