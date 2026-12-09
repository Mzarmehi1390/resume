import { JournalView } from '@/components/views/journal-view';

export const revalidate = 60;

export default function EnglishJournalPage() {
  return <JournalView locale="en" />;
}
