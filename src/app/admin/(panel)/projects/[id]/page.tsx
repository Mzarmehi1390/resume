import { ProjectScreen } from '@/components/admin/project-screen';

export const metadata = { title: 'ویرایش پروژه' };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  return <ProjectScreen id={(await params).id} searchParams={searchParams} />;
}
