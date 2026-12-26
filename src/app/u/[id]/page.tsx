import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { getViewer } from '@/lib/auth';
import { cardsByIds } from '@/lib/notes';
import { fmtDate, isUuid, plural } from '@/lib/format';
import { Avatar, Empty, Pagination } from '@/components/ui';
import { FollowButton } from '@/components/bookmark';
import { NoteList } from '@/components/note-card';
import { PAGE_SIZE } from '@/lib/constants';

async function profile(id: string) {
  if (!isUuid(id)) return null;
  const db = await supabaseServer();
  return (await db.from('profiles').select('*, institutions(name, slug), departments(name)').eq('id', id).maybeSingle()).data;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await profile((await params).id);
  return p ? { title: p.full_name, description: p.bio.slice(0, 160) || `Notes shared by ${p.full_name}.`, alternates: { canonical: `/u/${p.id}` } } : { title: 'Not found' };
}

export default async function Contributor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const p = await profile((await params).id);
  if (!p) notFound();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const db = await supabaseServer();
  const viewer = await getViewer();
  const [counts, following, notes, cols] = await Promise.all([
    db.rpc('follow_counts', { p_user: p.id }),
    viewer && viewer.id !== p.id ? db.from('follows').select('followee_id').eq('followee_id', p.id).eq('follower_id', viewer.id).maybeSingle() : null,
    db.from('notes').select('id', { count: 'exact' }).eq('owner_id', p.id).eq('visibility', 'public').eq('status', 'published').order('created_at', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    db.from('collections').select('id, name, description, collection_notes(note_id)').eq('owner_id', p.id).eq('visibility', 'public').order('name'),
  ]);
  const cards = await cardsByIds((notes.data ?? []).map((n) => n.id));
  const f = (counts.data ?? { followers: 0, following: 0 }) as { followers: number; following: number };
  const inst = p.institutions as { name: string; slug: string } | null;
  return (
    <div className="wrap pb-10">
      <div className="page-head flex flex-wrap items-start gap-5">
        <Avatar id={p.id} name={p.full_name} has={Boolean(p.avatar_path)} size={88} />
        <div className="grid min-w-0 flex-1 gap-1.5">
          <h1>{p.full_name}</h1>
          <p className="muted">{[(p.departments as { name: string } | null)?.name, p.academic_year].filter(Boolean).join(', ')}{inst && <> {p.departments || p.academic_year ? 'at ' : ''}<Link href={`/institutions/${inst.slug}`}>{inst.name}</Link></>}</p>
          {p.bio && <p className="prose-width whitespace-pre-line break-words">{p.bio}</p>}
          {p.interests.length > 0 && <ul className="flex flex-wrap gap-1.5" aria-label="Academic interests">{p.interests.map((i: string) => <li key={i} className="chip">{i}</li>)}</ul>}
          <p className="small muted">{plural(f.followers, 'follower')}, following {f.following}. Joined {fmtDate(p.created_at)}.</p>
        </div>
        {viewer?.id === p.id ? <Link className="btn" href="/dashboard/settings">Edit profile</Link> : <FollowButton userId={p.id} following={Boolean(following?.data)} signedIn={Boolean(viewer)} />}
      </div>
      <h2 className="mb-4 !text-2xl">Shared notes</h2>
      {cards.length ? <><NoteList notes={cards} /><Pagination page={page} total={notes.count ?? 0} size={PAGE_SIZE} href={(n) => `/u/${p.id}?page=${n}`} /></>
        : <Empty title="No public notes yet">When {p.full_name} shares a public note, it shows up here.</Empty>}
      {(cols.data?.length ?? 0) > 0 && <section className="mt-12"><h2 className="mb-4 !text-2xl">Public collections</h2><div className="tiles">{cols.data!.map((c) => (
        <Link key={c.id} href={`/collections/${c.id}`} className="tile"><h3>{c.name}</h3><p className="small muted">{c.description}</p><p className="small">{plural(c.collection_notes.length, 'note')}</p></Link>))}</div></section>}
    </div>
  );
}
