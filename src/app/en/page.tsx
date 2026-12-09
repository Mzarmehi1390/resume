import { HomeView } from '@/components/views/home-view';

export const revalidate = 60;

export default function EnglishHomePage() {
  return <HomeView locale="en" />;
}
