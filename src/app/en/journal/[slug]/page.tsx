import type { Metadata } from 'next';

import { PostView, postMetadata } from '@/components/views/post-view';
import { getContent } from '@/lib/content';

export const revalidate = 60;

export async function generateStaticParams() {
  const content = await getContent('en');
  return content.site.posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  return postMetadata('en', params.slug);
}

export default function EnglishJournalPostPage({ params }: { params: { slug: string } }) {
  return <PostView locale="en" slug={params.slug} />;
}
