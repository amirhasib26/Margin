import 'server-only';
import { cache } from 'react';
import { redirect, notFound } from 'next/navigation';
import { supabaseServer } from './supabase/server';

export type Viewer = { id: string; email: string; name: string; isAdmin: boolean; suspended: boolean; hasAvatar: boolean };

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const db = await supabaseServer();
  // getUser() validates the token with the auth server; never trust the cookie alone.
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: role }] = await Promise.all([
    db.from('profiles').select('full_name, avatar_path').eq('id', user.id).single(),
    db.from('user_roles').select('role, suspended').eq('user_id', user.id).single(),
  ]);
  return {
    id: user.id,
    email: user.email ?? '',
    name: profile?.full_name ?? 'Student',
    hasAvatar: Boolean(profile?.avatar_path),
    isAdmin: role?.role === 'admin' && !role.suspended,
    suspended: Boolean(role?.suspended),
  };
});

export async function requireViewer(next: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return viewer;
}

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await requireViewer('/admin');
  if (!viewer.isAdmin) notFound();
  return viewer;
}
