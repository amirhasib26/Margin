import Link from 'next/link';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { fmtDate } from '@/lib/format';
import { Empty } from '@/components/ui';
import { markNotificationsRead } from '@/actions/social';
import { Submit } from '@/components/forms';

export default async function Notifications() {
  const viewer = await requireViewer('/dashboard/notifications');
  const db = await supabaseServer();
  const { data } = await db.from('notifications').select('*').eq('user_id', viewer.id).order('created_at', { ascending: false }).limit(60);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>Notifications</h1>
        {data?.some((n) => !n.read_at) && <form action={markNotificationsRead}><Submit className="btn">Mark all as read</Submit></form>}</div>
      {data?.length ? <ul className="rows">{data.map((n) => (
        <li key={n.id} className="row"><div className="min-w-0"><Link href={n.link} className={n.read_at ? '' : 'font-bold'}>{n.message}</Link><p className="small muted">{fmtDate(n.created_at)}</p></div>{!n.read_at && <span className="badge">New</span>}</li>))}</ul>
        : <Empty title="Nothing yet">You’ll hear about new followers, reviews, replies and uploads from people you follow.</Empty>}
    </div>
  );
}
