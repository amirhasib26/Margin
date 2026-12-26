import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { setMessageHandled } from '@/actions/admin';
import { Submit } from '@/components/forms';
import { fmtDate } from '@/lib/format';

export default async function Messages() {
  await requireAdmin();
  const db = await supabaseServer();
  const { data } = await db.from('contact_messages').select('*').order('handled').order('created_at', { ascending: false }).limit(100);
  return (
    <div className="grid gap-5"><h1>Messages</h1><p className="muted">Contact form and rights-holder notices. Reply by email, then mark as handled.</p>
      <ul className="grid gap-3">{data?.map((m) => (
        <li key={m.id} className="panel grid gap-1.5"><p className="font-semibold capitalize">{m.topic}{m.handled && <span className="badge ml-2">handled</span>}</p>
          <p className="small muted">{m.name}, <a href={`mailto:${m.email}`}>{m.email}</a>, {fmtDate(m.created_at)}</p><p className="whitespace-pre-line break-words">{m.message}</p>
          {!m.handled && <form action={setMessageHandled}><input type="hidden" name="id" value={m.id} /><Submit className="btn btn-sm">Mark handled</Submit></form>}</li>))}
        {!data?.length && <li className="muted">No messages.</li>}</ul>
    </div>
  );
}
