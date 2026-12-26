import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/ui';
import { catalog, catalogCounts } from '@/lib/notes';
import { plural } from '@/lib/format';

export const metadata: Metadata = { title: 'Subjects', description: 'Browse student notes by subject.', alternates: { canonical: '/subjects' } };

export default async function Subjects() {
  const [{ subjects }, counts] = await Promise.all([catalog(), catalogCounts()]);
  return (
    <div className="wrap pb-10">
      <PageHead title="Subjects"><p>Pick a subject to see its public notes.</p></PageHead>
      <div className="tiles">{subjects.map((s) => (
        <Link key={s.id} href={`/subjects/${s.slug}`} className="tile"><h2 className="!text-xl">{s.name}</h2><p className="small muted">{s.description}</p><p className="small">{plural(counts.get(s.id) ?? 0, 'note')}</p></Link>))}</div>
    </div>
  );
}
