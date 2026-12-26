import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { cardsByIds } from '@/lib/notes';
import { NoteList } from './note-card';
import { Empty, Pagination } from './ui';
import { PAGE_SIZE } from '@/lib/constants';

/** Saved, recently viewed and downloaded notes share one layout. */
export async function NoteHistory({ table, order, path, title, empty, page }: {
  table: 'bookmarks' | 'note_views' | 'downloads'; order: string; path: string; title: string; empty: [string, string]; page: number;
}) {
  const viewer = await requireViewer(path);
  const db = await supabaseServer();
  const { data, count } = await db.from(table).select('note_id', { count: 'exact' }).eq('user_id', viewer.id)
    .order(order, { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const cards = await cardsByIds([...new Set((data ?? []).map((r) => r.note_id as string))]);
  return (
    <div className="grid gap-5">
      <h1>{title}</h1>
      {cards.length ? <NoteList notes={cards} /> : <Empty title={empty[0]} href="/explore" action="Explore notes">{empty[1]}</Empty>}
      <Pagination page={page} total={count ?? 0} size={PAGE_SIZE} href={(p) => `${path}?page=${p}`} />
    </div>
  );
}
