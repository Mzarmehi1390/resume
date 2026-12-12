import { ProjectScreen } from '@/components/admin/project-screen';

export const metadata = { title: 'پروژه تازه' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <ProjectScreen searchParams={searchParams} />;
}
