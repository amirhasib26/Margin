import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHead, Pagination } from './ui';
import { NoteList } from './note-card';
import { catalogCounts, searchNotes, catalog } from '@/lib/notes';
import { Empty } from './ui';
import { PAGE_SIZE } from '@/lib/constants';
import { plural } from '@/lib/format';

/** Shared by /subjects/[slug] and /institutions/[slug]. */
export async function CatalogDetail({ kind, slug, page }: { kind: 'subject' | 'institution'; slug: string; page: number }) {
  const cat = await catalog();
  const item = (kind === 'subject' ? cat.subjects : cat.institutions).find((x) => x.slug === slug);
  if (!item) notFound();
  const [{ notes }, counts] = await Promise.all([searchNotes({ [kind]: item.id, limit: PAGE_SIZE, page }), catalogCounts()]);
  const total = counts.get(item.id) ?? 0;
  const base = `/${kind}s/${slug}`;
  return (
    <div className="wrap pb-10">
      <PageHead title={item.name} actions={<Link className="btn" href={`/explore?${kind}=${item.id}`}>Search and filter these</Link>}>
        <p>{'description' in item ? item.description : [(item as { city?: string }).city, 'Bangladesh'].filter(Boolean).join(', ')} {plural(total, 'public note')}.</p>
      </PageHead>
      {notes.length ? <><NoteList notes={notes} /><Pagination page={page} total={total} size={PAGE_SIZE} href={(p) => `${base}?page=${p}`} /></>
        : <Empty title="No notes here yet" href="/upload" action="Share the first one">Be the first to share notes under {item.name}.</Empty>}
    </div>
  );
}
