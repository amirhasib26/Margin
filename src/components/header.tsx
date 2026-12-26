import Link from 'next/link';
import { Bell, Menu as MenuIcon, Search, Upload } from 'lucide-react';
import { getViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { signOut } from '@/actions/auth';
import { Logo, Mark } from './logo';
import { Menu, NavLink, ThemeToggle } from './header-client';
import { Avatar } from './ui';

const NAV = [['/explore', 'Explore Notes'], ['/subjects', 'Subjects'], ['/institutions', 'Institutions'], ['/community', 'Community']];

export async function Header() {
  const viewer = await getViewer();
  let unread = 0;
  if (viewer) {
    const db = await supabaseServer();
    unread = (await db.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', viewer.id).is('read_at', null)).count ?? 0;
  }
  return (
    <header className="border-b border-line bg-paper">
      <div className="wrap flex min-h-16 items-center gap-2">
        <Link href="/" aria-label="MARGIN home" className="mr-2 no-underline">
          <span className="hidden sm:inline"><Logo /></span><span className="sm:hidden"><Mark /></span>
        </Link>
        <nav aria-label="Main" className="hidden gap-0.5 lg:flex">{NAV.map(([h, l]) => <NavLink key={h} href={h}>{l}</NavLink>)}</nav>
        <div className="ml-auto flex items-center gap-1">
          <Link href="/explore#search" className="btn btn-quiet btn-sm max-[25rem]:!hidden" aria-label="Search notes"><Search size={18} /></Link>
          <ThemeToggle />
          {viewer ? (
            <>
              <Link href="/upload" className="btn btn-primary btn-sm"><Upload size={16} /><span className="hidden sm:inline">Share notes</span><span className="sr-only sm:hidden">Share notes</span></Link>
              <Link href="/dashboard/notifications" className="btn btn-quiet btn-sm relative" aria-label={`Notifications, ${unread} unread`}>
                <Bell size={18} />{unread > 0 && <span className="absolute right-0 top-0 rounded-full bg-amber px-1 text-[0.65rem] font-bold text-[#17243a]">{unread > 9 ? '9+' : unread}</span>}
              </Link>
              <Menu label="Your account" trigger={<Avatar id={viewer.id} name={viewer.name} has={viewer.hasAvatar} size={28} />}>
                <Link href="/dashboard">Dashboard</Link>
                <Link href="/dashboard/notes">My notes</Link>
                <Link href="/dashboard/collections">My collections</Link>
                <Link href={`/u/${viewer.id}`}>Public profile</Link>
                <Link href="/dashboard/settings">Profile settings</Link>
                {viewer.isAdmin && <Link href="/admin">Administration</Link>}
                <form action={signOut}><button type="submit">Sign out</button></form>
              </Menu>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="btn btn-quiet btn-sm">Sign In</Link>
              <Link href="/sign-up" className="btn btn-primary btn-sm">Get Started</Link>
            </>
          )}
          <Menu label="Open menu" className="lg:hidden" trigger={<MenuIcon size={20} />}>
            {NAV.map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}
          </Menu>
        </div>
      </div>
    </header>
  );
}
