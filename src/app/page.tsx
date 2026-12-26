import Link from 'next/link';
import { SearchBar } from '@/components/search-bar';
import { NoteList } from '@/components/note-card';
import { Avatar, Empty } from '@/components/ui';
import { cardsByIds, catalog, catalogCounts, searchNotes } from '@/lib/notes';
import { supabaseServer } from '@/lib/supabase/server';
import { plural } from '@/lib/format';

export type Contributor = { id: string; full_name: string; avatar_path: string | null; institution_name: string | null; note_count: number; downloads: number; followers: number };

const Heading = ({ title, href, link }: { title: string; href: string; link: string }) => (
  <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3"><h2>{title}</h2><Link href={href} className="small font-semibold">{link}</Link></div>
);

export default async function Home() {
  const db = await supabaseServer();
  const [cat, counts, trending, stats, people] = await Promise.all([
    catalog(), catalogCounts(), db.rpc('trending_notes', { p_limit: 4 }), db.rpc('platform_stats'), db.rpc('contributors', { p_limit: 4 }),
  ]);
  const hot = await cardsByIds(((trending.data ?? []) as { id: string }[]).map((r) => r.id));
  const latest = hot.length ? [] : (await searchNotes({ limit: 4 })).notes;
  const s = (stats.data ?? { notes: 0, contributors: 0, institutions: 0, downloads: 0 }) as Record<string, number>;
  const contributors = (people.data ?? []) as Contributor[];
  const byCount = <T extends { id: string; name: string }>(l: T[]) => [...l].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name));

  return (
    <>
      <section className="wrap section grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
        <div className="grid gap-6">
          <h1 className="!text-[clamp(2.5rem,1.4rem+4.4vw,4.4rem)] !leading-[1.04]">Your knowledge deserves a wider audience.</h1>
          <p className="lede">Discover, share and organize academic notes from students who learn just like you.</p>
          <SearchBar />
          <div className="flex flex-wrap gap-3"><Link href="/explore" className="btn">Explore Notes</Link><Link href="/upload" className="btn btn-amber">Share Your Notes</Link></div>
        </div>
        <figure className="hidden sm:block" aria-label="An illustration of a calculus note with remarks written in its margin">
          <div className="sheet py-6" aria-hidden="true">
            {[['', 'Integration by parts'], ['from the product rule', '∫ u dv = uv − ∫ v du'], ['', 'Take u = x, dv = eˣ dx'], ['differentiate u', 'du = dx,  v = eˣ'], ['', '∫ x eˣ dx = x eˣ − ∫ eˣ dx'], ['don’t forget + C', '= eˣ (x − 1) + C'], ['', ''], ['pick u by LIATE', 'Try: ∫ x ln x dx']].map(([m, t], i) => (
              <div key={i} className="sheet-line"><span>{m}</span><span className={i === 0 ? '!text-2xl' : ''}>{t}</span></div>
            ))}
          </div>
        </figure>
      </section>

      <section className="rule-top"><div className="wrap section">
        <Heading title="Popular subjects" href="/subjects" link="All subjects" />
        <div className="tiles">
          {byCount(cat.subjects).slice(0, 8).map((x) => (
            <Link key={x.id} href={`/subjects/${x.slug}`} className="tile"><h3>{x.name}</h3><p className="small muted">{plural(counts.get(x.id) ?? 0, 'note')}</p></Link>
          ))}
        </div>
      </div></section>

      <section className="rule-top"><div className="wrap section">
        {hot.length ? <><Heading title="Trending notes" href="/explore?sort=popular" link="Most popular" /><p className="muted small -mt-4 mb-6">Ranked by downloads, saves and reviews in the last 30 days.</p><NoteList notes={hot} /></>
          : <><Heading title={latest.length ? 'Newest notes' : 'Trending notes'} href="/explore" link="Explore" />
            {latest.length ? <NoteList notes={latest} /> : <Empty title="The first shelf is still empty" href="/upload" action="Share the first note">Notes appear here once students upload them, and rank here once others start using them.</Empty>}</>}
      </div></section>

      <section className="rule-top"><div className="wrap section">
        <Heading title="Browse by institution" href="/institutions" link="All institutions" />
        <ul className="rows grid sm:grid-cols-2 sm:gap-x-10">
          {byCount(cat.institutions).slice(0, 8).map((x) => (
            <li key={x.id} className="row"><Link href={`/institutions/${x.slug}`} className="font-display text-lg no-underline hover:underline">{x.name}</Link><span className="small muted">{plural(counts.get(x.id) ?? 0, 'note')}</span></li>
          ))}
        </ul>
      </div></section>

      <section className="rule-top"><div className="wrap section">
        <Heading title="Featured contributors" href="/community" link="Community" />
        {contributors.length ? (
          <div className="tiles">
            {contributors.map((c) => (
              <Link key={c.id} href={`/u/${c.id}`} className="tile">
                <Avatar id={c.id} name={c.full_name} has={Boolean(c.avatar_path)} size={48} /><h3>{c.full_name}</h3>
                <p className="small muted">{c.institution_name ?? 'Student'}</p><p className="small muted">{plural(c.note_count, 'note')}, {plural(c.downloads, 'download')}</p>
              </Link>
            ))}
          </div>
        ) : <Empty title="No contributors yet" href="/sign-up" action="Create an account">Students who share public notes are featured here, ordered by how often their notes are downloaded and saved.</Empty>}
      </div></section>

      <section className="rule-top bg-surface"><div className="wrap section">
        <h2 className="mb-6">How MARGIN works</h2>
        <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {[['Discover', 'Search by course code, topic or institution and filter to your semester.'], ['Learn', 'Read PDFs in your browser, save what helps and build a collection for each exam.'],
            ['Share', 'Upload your own notes. You choose who sees them and whether they can be downloaded.'], ['Grow', 'Reviews and discussion show what was useful, and followers hear about your next upload.']].map(([t, d], i) => (
            <li key={t} className="border-l-2 border-amber pl-4"><h3><span className="muted mr-2">{i + 1}.</span>{t}</h3><p className="muted small mt-2">{d}</p></li>
          ))}
        </ol>
      </div></section>

      <section className="rule-top"><div className="wrap section">
        <h2 className="mb-6">The library today</h2>
        <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {[['Public notes', s.notes], ['Contributors', s.contributors], ['Institutions with notes', s.institutions], ['Downloads', s.downloads]].map(([l, v]) => (
            <div key={l} className="stat flex flex-col-reverse"><dt className="muted small">{l}</dt><dd><b>{Number(v).toLocaleString('en')}</b></dd></div>
          ))}
        </dl>
        <p className="muted small mt-4">Counted live from the database.</p>
      </div></section>

      <section className="wrap"><div className="grid gap-5 rounded-md bg-[#17243a] px-6 py-12 text-[#f7f5ef] sm:px-12">
        <h2>Someone is revising what you already understand.</h2>
        <p className="max-w-xl text-[#c9d0dc]">Share the notes that got you through the course. Good notes travel.</p>
        <div className="flex flex-wrap gap-3"><Link href="/upload" className="btn btn-amber">Share Your Notes</Link><Link href="/explore" className="btn btn-quiet !border-[#c9d0dc] !text-[#f7f5ef]">Explore Notes</Link></div>
      </div></section>
    </>
  );
}
