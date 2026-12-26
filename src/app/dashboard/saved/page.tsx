import { NoteHistory } from '@/components/note-history';
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <NoteHistory table="bookmarks" order="created_at" path="/dashboard/saved" title="Saved notes" empty={['Nothing saved yet', 'Use the bookmark on any note to keep it here.']} page={Math.max(1, Number((await searchParams).page) || 1)} />;
}
