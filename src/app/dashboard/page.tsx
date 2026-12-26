import Link from 'next/link';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { cardsByIds } from '@/lib/notes';
import { NoteList } from '@/components/note-card';
import { Empty } from '@/components/ui';

export default async function Overview({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const viewer = await requireViewer('/dashboard');
  const db = await supabaseServer();
  const [{ data: s }, recent, { data: profile }, { notice }] = await Promise.all([
    db.rpc('my_stats'),
    db.from('note_views').select('note_id').eq('user_id', viewer.id).order('viewed_at', { ascending: false }).limit(3),
    db.from('profiles').select('institution_id').eq('id', viewer.id).single(),
    searchParams,
  ]);
  const stats = (s ?? {}) as Record<string, number>;
  const cards = await cardsByIds((recent.data ?? []).map((r) => r.note_id));
  return (
    <div className="grid gap-8">
      <h1>Overview</h1>
      {notice === 'welcome' && <p role="status" className="alert alert-ok">Your email is confirmed. Welcome to MARGIN.</p>}
      {notice === 'password' && <p role="status" className="alert alert-ok">Your password has been changed.</p>}
      {viewer.suspended && <p className="alert alert-error">Your account is suspended. You can read and download, but not post. <Link href="/contact">Contact us</Link> if you think this is a mistake.</p>}
      {!profile?.institution_id && <p className="alert alert-info">Add your institution and interests so classmates know who you are. <Link href="/dashboard/settings">Complete your profile</Link></p>}
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[['Notes uploaded', stats.uploaded, '/dashboard/notes'], ['Notes saved', stats.saved, '/dashboard/saved'], ['Downloads of your notes', stats.downloads_of_mine, '/dashboard/notes'], ['Collections', stats.collections, '/dashboard/collections']].map(([l, v, h]) => (
          <div key={l as string} className="panel stat flex flex-col-reverse"><dt className="small muted"><Link href={h as string}>{l}</Link></dt><dd><b>{v ?? 0}</b></dd></div>))}
      </dl>
      <section><h2 className="!text-xl mb-2">Your activity</h2>
        <p className="muted">{stats.uploads_30d ?? 0} uploaded in the last 30 days. {stats.reviews_written ?? 0} reviews and {stats.comments_written ?? 0} comments written. {stats.followers ?? 0} followers.</p></section>
      <section><h2 className="!text-xl mb-4">Continue reading</h2>
        {cards.length ? <NoteList notes={cards} /> : <Empty title="Nothing viewed yet" href="/explore" action="Explore notes">Notes you open will be easy to find again here.</Empty>}</section>
    </div>
  );
}
