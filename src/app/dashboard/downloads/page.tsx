import { NoteHistory } from '@/components/note-history';
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <NoteHistory table="downloads" order="created_at" path="/dashboard/downloads" title="Download history" empty={['No downloads yet', 'Notes you download while signed in are listed here.']} page={Math.max(1, Number((await searchParams).page) || 1)} />;
}
