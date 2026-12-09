import { SearchView } from '@/components/views/search-view';

export const revalidate = 60;

export default function SearchPage({
  searchParams,
}: {
  searchParams: { q?: string; type?: string; page?: string };
}) {
  return (
    <SearchView
      locale="fa"
      query={searchParams.q ?? ''}
      type={searchParams.type ?? 'all'}
      page={searchParams.page ?? '1'}
    />
  );
}
