import { PostListScreen, type SP } from '@/components/admin/post-screens';

export const metadata = { title: 'نوشته‌ها' };

export default function Page({ searchParams }: { searchParams: SP }) {
  return <PostListScreen type="post" searchParams={searchParams} />;
}
