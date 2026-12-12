import { PostEditScreen, type SP } from '@/components/admin/post-screens';

export const metadata = { title: 'افزودن' };

export default function Page({ searchParams }: { searchParams: SP }) {
  return <PostEditScreen type="post" searchParams={searchParams} />;
}
