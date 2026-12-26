import Link from 'next/link';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { fmtDate } from '@/lib/format';
import { Empty } from '@/components/ui';
import { ConfirmButton } from '@/components/forms';
import { deleteFeedback } from '@/actions/social';

type R = { id: string; rating: number; body: string; created_at: string; note_id: string; notes: { title: string } | null; profiles?: { full_name: string } | null };

export default async function Reviews() {
  const viewer = await requireViewer('/dashboard/reviews');
  const db = await supabaseServer();
  const [given, received] = await Promise.all([
    db.from('reviews').select('id, rating, body, created_at, note_id, notes(title)').eq('user_id', viewer.id).order('created_at', { ascending: false }).limit(50),
    db.from('reviews').select('id, rating, body, created_at, note_id, notes!inner(title, owner_id), profiles(full_name)').eq('notes.owner_id', viewer.id).order('created_at', { ascending: false }).limit(50),
  ]);
  const list = (rows: R[], mine: boolean) => (
    <ul className="rows">{rows.map((r) => (
      <li key={r.id} className="row !items-start"><div className="min-w-0 flex-1 basis-60">
        <Link href={`/notes/${r.note_id}#reviews`} className="font-semibold">{r.notes?.title ?? 'A note that is no longer listed'}</Link>
        <p className="small muted">{mine ? '' : `${r.profiles?.full_name}, `}{r.rating}/5, {fmtDate(r.created_at)}</p>{r.body && <p className="break-words">{r.body}</p>}</div>
        {mine && <ConfirmButton action={deleteFeedback} values={{ id: r.id, kind: 'review' }} label="Delete" question="Remove this review?" />}</li>))}</ul>
  );
  return (
    <div className="grid gap-8">
      <h1>Reviews</h1>
      <section><h2 className="!text-xl mb-2">On your notes</h2>{received.data?.length ? list(received.data as unknown as R[], false) : <Empty title="No reviews of your notes yet">Reviews from readers appear here.</Empty>}</section>
      <section><h2 className="!text-xl mb-2">Written by you</h2>{given.data?.length ? list(given.data as unknown as R[], true) : <Empty title="You haven’t reviewed a note" href="/explore" action="Explore notes">A short review helps the next reader choose.</Empty>}</section>
    </div>
  );
}
