import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageHead } from '@/components/ui';
import { catalog, catalogCounts } from '@/lib/notes';
import { plural } from '@/lib/format';

export const metadata: Metadata = { title: 'Institutions', description: 'Browse notes from universities and colleges in Bangladesh.', alternates: { canonical: '/institutions' } };

export default async function Institutions({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim().toLowerCase();
  const [{ institutions }, counts] = await Promise.all([catalog(), catalogCounts()]);
  const list = institutions.filter((i) => `${i.name} ${i.city} ${i.slug}`.toLowerCase().includes(q));
  return (
    <div className="wrap pb-10">
      <PageHead title="Institutions"><p>Universities and colleges. Missing yours? <Link href="/contact">Ask us to add it</Link>.</p></PageHead>
      <form role="search" className="mb-6 flex max-w-lg gap-2"><input className="input" name="q" type="search" defaultValue={q} aria-label="Find an institution" placeholder="Name or city" /><button className="btn" type="submit">Find</button></form>
      {list.length ? <ul className="rows">{list.map((i) => (
        <li key={i.id} className="row"><div><Link href={`/institutions/${i.slug}`} className="font-display text-xl no-underline hover:underline">{i.name}</Link><p className="small muted capitalize">{i.kind}{i.city ? `, ${i.city}` : ''}</p></div><span className="small muted">{plural(counts.get(i.id) ?? 0, 'note')}</span></li>))}</ul>
        : <Empty title="No institution matches" href="/institutions" action="Show all">Check the spelling or try the city name.</Empty>}
    </div>
  );
}
