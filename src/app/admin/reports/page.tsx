import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { resolveReport } from '@/actions/admin';
import { Submit, ConfirmButton } from '@/components/forms';
import { fmtDate } from '@/lib/format';
import { REPORT_REASONS } from '@/lib/constants';

export default async function Reports() {
  await requireAdmin();
  const db = await supabaseServer();
  const { data, error } = await db.from('reports').select('*, notes(id, title, status), comments(note_id, body), profiles(full_name)').order('status').order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const open = data?.filter((r) => r.status === 'open') ?? [];
  const closed = data?.filter((r) => r.status !== 'open') ?? [];
  return (
    <div className="grid gap-5"><h1>Reports</h1>
      <ul className="grid gap-3">{open.map((r) => (
        <li key={r.id} className="panel grid gap-2">
          <p className="font-semibold">{REPORT_REASONS[r.reason as keyof typeof REPORT_REASONS]}</p>
          <p className="small muted">From {r.profiles?.full_name}, {fmtDate(r.created_at)}</p>
          {r.details && <p className="break-words">{r.details}</p>}
          {r.notes ? <p>Note: <Link href={`/notes/${r.notes.id}`}>{r.notes.title}</Link> <span className="badge">{r.notes.status}</span></p>
            : <p>Comment on <Link href={`/notes/${r.comments?.note_id}#discussion`}>a note</Link>: <q>{r.comments?.body}</q></p>}
          <div className="flex flex-wrap gap-2">
            <ConfirmButton action={resolveReport} values={{ id: r.id, outcome: 'remove' }} label="Remove content" question="Uphold this report and remove the content?" />
            <form action={resolveReport}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="outcome" value="dismiss" /><Submit className="btn btn-sm">Dismiss</Submit></form>
          </div></li>))}
        {!open.length && <li className="muted">No open reports.</li>}</ul>
      {closed.length > 0 && <section><h2 className="!text-xl mb-2">Closed</h2><ul className="rows">{closed.map((r) => <li key={r.id} className="row small"><span>{REPORT_REASONS[r.reason as keyof typeof REPORT_REASONS]}: {r.notes?.title ?? 'comment'}</span><span className="badge">{r.status}</span></li>)}</ul></section>}
    </div>
  );
}
