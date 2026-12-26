import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { fmtDate } from '@/lib/format';

export default async function Activity() {
  await requireAdmin();
  const db = await supabaseServer();
  const [notes, users, log] = await Promise.all([
    db.from('notes').select('id, title, created_at').order('created_at', { ascending: false }).limit(10),
    db.from('profiles').select('id, full_name, created_at').order('created_at', { ascending: false }).limit(10),
    db.from('moderation_log').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(30),
  ]);
  return (
    <div className="grid gap-8"><h1>Activity</h1>
      <section><h2 className="!text-xl mb-2">Moderation log</h2><ul className="rows">{log.data?.map((l) => <li key={l.id} className="row small"><span className="min-w-0 break-all">{l.profiles?.full_name ?? 'Unknown'}: {l.action.replace(/_/g, ' ')} {l.detail}</span><span className="muted">{fmtDate(l.created_at)}</span></li>)}{!log.data?.length && <li className="row muted">No moderator actions yet.</li>}</ul></section>
      <section><h2 className="!text-xl mb-2">Latest uploads</h2><ul className="rows">{notes.data?.map((n) => <li key={n.id} className="row small"><Link href={`/notes/${n.id}`}>{n.title}</Link><span className="muted">{fmtDate(n.created_at)}</span></li>)}</ul></section>
      <section><h2 className="!text-xl mb-2">Newest members</h2><ul className="rows">{users.data?.map((u) => <li key={u.id} className="row small"><Link href={`/u/${u.id}`}>{u.full_name}</Link><span className="muted">{fmtDate(u.created_at)}</span></li>)}</ul></section>
    </div>
  );
}
