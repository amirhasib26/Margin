import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { setNoteStatus } from '@/actions/admin';
import { deleteNote } from '@/actions/notes';
import { ConfirmButton, Submit } from '@/components/forms';
import { Pagination } from '@/components/ui';
import { fmtDate } from '@/lib/format';

const SIZE = 25;
const STATUSES = ['all', 'flagged', 'published', 'rejected', 'removed'];
export default async function AdminNotes({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status ?? '') ? sp.status! : 'all';
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await supabaseServer();
  let q = db.from('notes').select('id, title, status, visibility, created_at, profiles!notes_owner_id_fkey(full_name)', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  if (status !== 'all') q = q.eq('status', status);
  const { data, count, error } = await q;
  if (error) throw new Error(error.message);
  const act = (id: string, to: string, label: string) => (
    <form action={setNoteStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={to} /><Submit className="btn btn-sm">{label}</Submit></form>
  );
  return (
    <div className="grid gap-5"><h1>Resources</h1>
      <nav aria-label="Status" className="flex flex-wrap gap-2">{STATUSES.map((s) => <Link key={s} className="chip capitalize" aria-current={s === status || undefined} style={s === status ? { background: 'var(--mat)', fontWeight: 700 } : undefined} href={`/admin/notes?status=${s}`}>{s}</Link>)}</nav>
      <ul className="rows">{data?.map((n) => (
        <li key={n.id} className="row"><div className="min-w-0 flex-1 basis-60"><Link href={`/notes/${n.id}`} className="font-semibold break-words">{n.title}</Link>
          <p className="small muted">{(n.profiles as unknown as { full_name: string }).full_name}, {fmtDate(n.created_at)} <span className="badge">{n.status}</span> <span className="badge">{n.visibility}</span></p></div>
          <div className="flex flex-wrap gap-2">
            {n.status !== 'published' && act(n.id, 'published', 'Approve')}
            {n.status === 'flagged' && act(n.id, 'rejected', 'Reject')}
            {n.status === 'published' && act(n.id, 'flagged', 'Hold for review')}
            {n.status !== 'removed' && act(n.id, 'removed', 'Remove')}
            <ConfirmButton action={deleteNote} values={{ id: n.id }} label="Delete file" question="Permanently delete this note and its file? This can’t be undone." />
          </div></li>))}
        {!data?.length && <li className="row muted">Nothing with this status.</li>}</ul>
      <Pagination page={page} total={count ?? 0} size={SIZE} href={(p) => `/admin/notes?status=${status}&page=${p}`} />
    </div>
  );
}
