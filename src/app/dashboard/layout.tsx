import type { Metadata } from 'next';
import { requireViewer } from '@/lib/auth';
import { DashNav } from '@/components/dash-nav';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer('/dashboard');
  return (
    <div className="wrap py-8"><div className="margined">
      <aside className="in-margin">
        <p className="font-display mb-3 text-xl break-words">{viewer.name}</p>
        <DashNav label="Dashboard" items={[['/dashboard', 'Overview'], ['/dashboard/notes', 'Uploaded notes'], ['/dashboard/saved', 'Saved notes'], ['/dashboard/collections', 'My collections'],
          ['/dashboard/recent', 'Recently viewed'], ['/dashboard/downloads', 'Download history'], ['/dashboard/reviews', 'Reviews'], ['/dashboard/notifications', 'Notifications'], ['/dashboard/settings', 'Profile settings']]} />
      </aside>
      <div className="page-body min-w-0">{children}</div>
    </div></div>
  );
}
