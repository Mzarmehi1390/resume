import { JournalView } from '@/components/views/journal-view';

export const revalidate = 60;

export default function JournalPage() {
  return <JournalView locale="fa" />;
}
