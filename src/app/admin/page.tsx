import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { fmtBytes } from '@/lib/format';

export default async function Admin() {
  await requireAdmin();
  const db = await supabaseServer();
  const { data } = await db.rpc('admin_stats');
  const s = data as Record<string, number>;
  return (
    <div className="grid gap-5"><h1>Statistics</h1>
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-3">{[['Users', s.users], ['New users, 7 days', s.new_users_7d], ['Notes', s.notes], ['New notes, 7 days', s.new_notes_7d], ['Under review', s.flagged], ['Open reports', s.open_reports], ['Unhandled messages', s.open_messages], ['Downloads', s.downloads], ['Reviews', s.reviews], ['File storage', fmtBytes(Number(s.storage_bytes))]].map(([l, v]) => (
        <div key={l} className="panel stat flex flex-col-reverse"><dt className="small muted">{l}</dt><dd><b>{v}</b></dd></div>))}</dl></div>
  );
}
