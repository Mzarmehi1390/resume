import { PostEditScreen, type SP } from '@/components/admin/post-screens';

export const metadata = { title: 'ویرایش' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  return <PostEditScreen type="page" id={(await params).id} searchParams={searchParams} />;
}
