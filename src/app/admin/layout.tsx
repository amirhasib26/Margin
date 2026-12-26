import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth';
import { DashNav } from '@/components/dash-nav';

export const metadata: Metadata = { title: 'Administration', robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="wrap py-8"><div className="margined">
      <aside className="in-margin"><p className="font-display mb-3 text-xl">Administration</p>
        <DashNav label="Administration" items={[['/admin', 'Statistics'], ['/admin/users', 'Users'], ['/admin/notes', 'Resources'], ['/admin/reports', 'Reports'], ['/admin/messages', 'Messages'], ['/admin/catalog', 'Catalogue'], ['/admin/activity', 'Activity']]} /></aside>
      <div className="page-body min-w-0">{children}</div>
    </div></div>
  );
}
