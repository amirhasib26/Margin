import Link from 'next/link';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { fmtDate, plural } from '@/lib/format';
import { Empty, Pagination } from '@/components/ui';
import { ConfirmButton } from '@/components/forms';
import { deleteNote } from '@/actions/notes';

const SIZE = 20;
export default async function MyNotes({ searchParams }: { searchParams: Promise<{ notice?: string; page?: string }> }) {
  const viewer = await requireViewer('/dashboard/notes');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await supabaseServer();
  const { data, count } = await db.from('notes').select('id, title, visibility, status, download_count, bookmark_count, created_at', { count: 'exact' })
    .eq('owner_id', viewer.id).order('created_at', { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>Uploaded notes</h1><Link href="/upload" className="btn btn-primary">Share notes</Link></div>
      {sp.notice === 'deleted' && <p role="status" className="alert alert-ok">Note deleted.</p>}
      {data?.length ? <ul className="rows">{data.map((n) => (
        <li key={n.id} className="row"><div className="min-w-0 flex-1 basis-60">
          <Link href={`/notes/${n.id}`} className="font-display text-lg break-words">{n.title}</Link>
          <p className="small muted">{fmtDate(n.created_at)}, {plural(n.download_count, 'download')}, {plural(n.bookmark_count, 'save')} <span className="badge">{n.visibility}</span> {n.status !== 'published' && <span className="badge" style={{ color: 'var(--danger)' }}>{n.status === 'flagged' ? 'under review' : n.status}</span>}</p></div>
          <div className="flex gap-2"><Link className="btn btn-sm" href={`/notes/${n.id}/edit`}>Edit</Link><ConfirmButton action={deleteNote} values={{ id: n.id }} label="Delete" question={`Delete “${n.title}” permanently?`} /></div></li>))}</ul>
        : <Empty title="You haven’t shared any notes" href="/upload" action="Share your first note">Lecture notes, summaries and solved questions all help someone.</Empty>}
      <Pagination page={page} total={count ?? 0} size={SIZE} href={(p) => `/dashboard/notes?page=${p}`} />
    </div>
  );
}
