import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { setUser } from '@/actions/admin';
import { ConfirmButton } from '@/components/forms';
import { Pagination } from '@/components/ui';
import { fmtDate } from '@/lib/format';

const SIZE = 25;
export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const page = Math.max(1, Number(sp.page) || 1);
  const db = await supabaseServer();
  let query = db.from('profiles').select('id, full_name, created_at', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  if (q) query = query.ilike('full_name', `%${q.replace(/[%_\\]/g, '\\$&')}%`);
  const { data, count } = await query;
  const { data: roles } = await db.from('user_roles').select('user_id, role, suspended').in('user_id', (data ?? []).map((u) => u.id));
  return (
    <div className="grid gap-5"><h1>Users</h1>
      <form className="flex max-w-md gap-2" role="search"><input className="input" name="q" type="search" defaultValue={q} aria-label="Search users by name" placeholder="Name" /><button className="btn">Search</button></form>
      <ul className="rows">{data?.map((u) => {
        const r = roles?.find((x) => x.user_id === u.id);
        const role = r?.role ?? 'student';
        const suspended = Boolean(r?.suspended);
        return (
          <li key={u.id} className="row"><div><Link href={`/u/${u.id}`} className="font-semibold">{u.full_name}</Link>
            <p className="small muted">Joined {fmtDate(u.created_at)} <span className="badge">{role}</span> {suspended && <span className="badge" style={{ color: 'var(--danger)' }}>suspended</span>}</p></div>
            {u.id === me.id ? <span className="small muted">This is you</span> : <div className="flex flex-wrap gap-2">
              <ConfirmButton action={setUser} values={{ id: u.id, role, suspended: String(!suspended) }} label={suspended ? 'Restore' : 'Suspend'} question={`${suspended ? 'Restore' : 'Suspend'} ${u.full_name}?`} />
              <ConfirmButton action={setUser} values={{ id: u.id, role: role === 'admin' ? 'student' : 'admin', suspended: String(suspended) }} label={role === 'admin' ? 'Remove admin' : 'Make admin'} question={`Change the role of ${u.full_name}?`} className="btn btn-sm" />
            </div>}</li>
        );
      })}</ul>
      <Pagination page={page} total={count ?? 0} size={SIZE} href={(p) => `/admin/users?q=${encodeURIComponent(q)}&page=${p}`} />
    </div>
  );
}
