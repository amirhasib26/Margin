import { NoteHistory } from '@/components/note-history';
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <NoteHistory table="note_views" order="viewed_at" path="/dashboard/recent" title="Recently viewed" empty={['Nothing viewed yet', 'Notes you open while signed in appear here.']} page={Math.max(1, Number((await searchParams).page) || 1)} />;
}
