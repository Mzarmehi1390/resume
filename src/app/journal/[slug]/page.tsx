import type { Metadata } from 'next';

import { PostView, postMetadata } from '@/components/views/post-view';
import { getContent } from '@/lib/content';

export const revalidate = 60;

export async function generateStaticParams() {
  const content = await getContent('fa');
  return content.site.posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  return postMetadata('fa', params.slug);
}

export default function JournalPostPage({ params }: { params: { slug: string } }) {
  return <PostView locale="fa" slug={params.slug} />;
}
