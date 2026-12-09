import { HomeView } from '@/components/views/home-view';

/**
 * The Persian home page: statically rendered, revalidated so a CMS save appears
 * within a minute without a rebuild.
 */
export const revalidate = 60;

export default function HomePage() {
  return <HomeView locale="fa" />;
}
