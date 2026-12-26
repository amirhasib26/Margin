import type { Metadata } from 'next';
import { CatalogDetail } from '@/components/collection-page';
import { catalog } from '@/lib/notes';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = (await catalog()).subjects.find((x) => x.slug === slug);
  return item ? { title: `${item.name} notes`, description: `Student notes for ${item.name} on MARGIN.`, alternates: { canonical: `/subjects/${slug}` } } : { title: 'Not found' };
}

export default async function SubjectPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  return <CatalogDetail kind="subject" slug={(await params).slug} page={Math.max(1, Number((await searchParams).page) || 1)} />;
}
