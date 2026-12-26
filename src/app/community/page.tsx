import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar, Empty, PageHead } from '@/components/ui';
import { supabaseServer } from '@/lib/supabase/server';
import { fmtDate, plural } from '@/lib/format';
import type { Contributor } from '../page';

export const metadata: Metadata = { title: 'Community', description: 'Students sharing notes, their reviews and discussions.', alternates: { canonical: '/community' } };

export default async function Community() {
  const db = await supabaseServer();
  const [people, reviews, comments] = await Promise.all([
    db.rpc('contributors', { p_limit: 24 }),
    db.from('reviews').select('id, rating, body, created_at, user_id, profiles(full_name), notes!inner(id, title)').neq('body', '').eq('notes.visibility', 'public').eq('notes.status', 'published').order('created_at', { ascending: false }).limit(6),
    db.from('comments').select('id, body, created_at, user_id, profiles(full_name), notes!inner(id, title)').eq('notes.visibility', 'public').eq('notes.status', 'published').order('created_at', { ascending: false }).limit(6),
  ]);
  const list = (people.data ?? []) as Contributor[];
  type Item = { id: string; body: string; created_at: string; user_id: string; rating?: number; profiles: unknown; notes: unknown };
  const feed = (title: string, items: Item[], anchor: string, empty: string) => (
    <section><h2 className="!text-2xl mb-2">{title}</h2>
      <ul className="rows">{items.map((r) => {
        const note = r.notes as { id: string; title: string };
        return <li key={r.id} className="grid gap-1 border-b border-line py-3">
          <p className="small"><Link href={`/u/${r.user_id}`} className="font-bold">{(r.profiles as { full_name: string }).full_name}</Link> <span className="muted">{r.rating ? `rated ${r.rating}/5` : 'commented'}, {fmtDate(r.created_at)}</span></p>
          <p className="line-clamp-3 break-words">{r.body}</p>
          <Link className="small muted" href={`/notes/${note.id}#${anchor}`}>{note.title}</Link></li>;
      })}{!items.length && <li className="row muted">{empty}</li>}</ul></section>
  );
  return (
    <div className="wrap pb-10">
      <PageHead title="Community"><p>The people behind the notes, and what readers are saying. Follow a contributor to hear about their next upload.</p></PageHead>
      {list.length ? <div className="tiles">{list.map((c) => (
        <Link key={c.id} href={`/u/${c.id}`} className="tile"><Avatar id={c.id} name={c.full_name} has={Boolean(c.avatar_path)} size={44} /><h2 className="!text-lg">{c.full_name}</h2>
          <p className="small muted">{c.institution_name ?? 'Student'}</p><p className="small muted">{plural(c.note_count, 'note')}, {plural(c.followers, 'follower')}</p></Link>))}</div>
        : <Empty title="No contributors yet" href="/upload" action="Share a note">Share a public note to appear here.</Empty>}
      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        {feed('Recent reviews', (reviews.data ?? []) as Item[], 'reviews', 'No written reviews yet.')}
        {feed('Recent discussion', (comments.data ?? []) as Item[], 'discussion', 'No discussions yet.')}
      </div>
      <p className="muted small mt-10">Seen something that shouldn’t be here? Use Report on the note or comment, or read our <Link href="/copyright">takedown procedure</Link>.</p>
    </div>
  );
}
