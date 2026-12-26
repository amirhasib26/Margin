import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { LayoutGrid, List } from 'lucide-react';
import { SearchBar } from '@/components/search-bar';
import { FilterForm } from '@/components/filter-form';
import { NoteList } from '@/components/note-card';
import { CardSkeletons, Empty, PageHead, Pagination } from '@/components/ui';
import { catalog, searchNotes } from '@/lib/notes';
import { supabaseServer } from '@/lib/supabase/server';
import { DOC_TYPES, LANGUAGES, PAGE_SIZE, SORTS, TERMS } from '@/lib/constants';
import { isUuid, plural } from '@/lib/format';

export const metadata: Metadata = { title: 'Explore notes', description: 'Search and filter academic notes by institution, subject, course, semester and more.', alternates: { canonical: '/explore' } };

type Raw = Record<string, string | string[] | undefined>;
const FILTERS = ['institution', 'department', 'subject', 'course', 'year', 'term', 'type', 'language'] as const;

/** Only well-formed values reach the database; anything else in the URL is ignored. */
function clean(raw: Raw) {
  const get = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string).trim() : '');
  const p: Record<string, string> = {};
  const q = get('q').slice(0, 120);
  if (q) p.q = q;
  for (const k of ['institution', 'department', 'subject', 'course']) if (isUuid(get(k))) p[k] = get(k);
  if (/^(19|20)\d\d$/.test(get('year'))) p.year = get('year');
  if (get('term') in TERMS) p.term = get('term');
  if (get('type') in DOC_TYPES) p.type = get('type');
  if (get('language') in LANGUAGES) p.language = get('language');
  if (get('sort') in SORTS) p.sort = get('sort');
  if (get('view') === 'list') p.view = 'list';
  const page = Number(get('page'));
  if (Number.isInteger(page) && page > 1 && page < 10000) p.page = String(page);
  return p;
}
const link = (p: Record<string, string>, patch: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries({ ...p, ...patch }).filter((e): e is [string, string] => Boolean(e[1])));
  return q.size ? `/explore?${q}` : '/explore';
};

async function Results({ p }: { p: Record<string, string> }) {
  const page = Number(p.page ?? 1);
  const sort = p.sort ?? (p.q ? 'relevance' : 'newest');
  const { notes, total } = await searchNotes({ ...p, year: p.year ? Number(p.year) : undefined, sort, page, limit: PAGE_SIZE });
  if (!notes.length) {
    return page > 1 ? <Empty title="Nothing on this page" href={link(p, { page: undefined })} action="Go to the first page">The results end earlier than this.</Empty>
      : <Empty title="No notes match yet" href="/explore" action="Clear search and filters">Try fewer filters, a shorter phrase or the course code. If you have notes on this, sharing them helps the next person.</Empty>;
  }
  return (
    <>
      <p className="muted small mb-4" role="status">{plural(total, 'note')}</p>
      <NoteList notes={notes} view={p.view} />
      <Pagination page={page} total={total} size={PAGE_SIZE} href={(n) => link(p, { page: n > 1 ? String(n) : undefined })} />
    </>
  );
}

export default async function Explore({ searchParams }: { searchParams: Promise<Raw> }) {
  const p = clean(await searchParams);
  const cat = await catalog();
  const db = await supabaseServer();
  let courses = db.from('courses').select('id, code, name').order('code').limit(300);
  if (p.institution) courses = courses.eq('institution_id', p.institution);
  if (p.subject) courses = courses.eq('subject_id', p.subject);
  const { data: courseList } = await courses;

  const ids = (l: { id: string; name: string }[]) => l.map((x) => [x.id, x.name] as [string, string]);
  const thisYear = new Date().getFullYear();
  const selects: [typeof FILTERS[number], string, [string, string][]][] = [
    ['institution', 'Institution', ids(cat.institutions)], ['department', 'Department', ids(cat.departments)], ['subject', 'Subject', ids(cat.subjects)],
    ['course', 'Course', (courseList ?? []).map((c) => [c.id, [c.code, c.name !== c.code ? c.name : ''].filter(Boolean).join(' ')])],
    ['year', 'Academic year', Array.from({ length: 10 }, (_, i) => [String(thisYear - i), String(thisYear - i)])],
    ['term', 'Semester or term', Object.entries(TERMS)], ['type', 'Document type', Object.entries(DOC_TYPES)], ['language', 'Language', Object.entries(LANGUAGES)],
  ];
  const activeFilters = FILTERS.filter((k) => p[k]);
  const sort = p.sort ?? (p.q ? 'relevance' : 'newest');

  return (
    <div className="wrap pb-10">
      <PageHead title="Explore notes"><p>Search titles, descriptions, subjects, courses, topics and tags.</p></PageHead>
      <SearchBar key={p.q ?? ''} initial={p.q} hidden={Object.fromEntries(Object.entries(p).filter(([k]) => !['q', 'page', 'sort'].includes(k)))} />
      <div className="margined mt-8">
        <aside className="in-margin" aria-label="Filters">
          <FilterForm key={link(p, {})} active={activeFilters.length}>
            {p.q && <input type="hidden" name="q" value={p.q} />}
            {p.view && <input type="hidden" name="view" value={p.view} />}
            <label className="field"><span className="label">Sort by</span>
              <select className="input" name="sort" defaultValue={sort}>
                {Object.entries(SORTS).filter(([v]) => v !== 'relevance' || p.q).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></label>
            {selects.map(([name, label, options]) => (
              <label key={name} className="field"><span className="label">{label}</span>
                <select className="input" name={name} defaultValue={p[name] ?? ''}>
                  <option value="">Any</option>
                  {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></label>
            ))}
            <button type="submit" className="btn btn-primary">Apply filters</button>
            {activeFilters.length > 0 && <Link className="btn" href={link(p.q ? { q: p.q } : {}, { view: p.view })}>Clear filters</Link>}
            {sort === 'popular' && <p className="hint">Popularity counts downloads three times, and saves and reviews twice.</p>}
          </FilterForm>
        </aside>
        <div className="page-body min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <ul className="flex flex-wrap gap-2" aria-label="Active filters">
              {activeFilters.map((k) => {
                const label = selects.find((s) => s[0] === k)![2].find((o) => o[0] === p[k])?.[1] ?? p[k];
                return <li key={k}><Link className="chip" href={link(p, { [k]: undefined, page: undefined })} aria-label={`Remove filter ${label}`}>{label} ×</Link></li>;
              })}
            </ul>
            <div className="ml-auto flex gap-1" role="group" aria-label="Layout">
              <Link href={link(p, { view: undefined })} className="btn btn-sm" aria-current={!p.view || undefined} aria-label="Grid view" style={!p.view ? { background: 'var(--mat)' } : undefined}><LayoutGrid size={16} /></Link>
              <Link href={link(p, { view: 'list' })} className="btn btn-sm" aria-current={p.view ? true : undefined} aria-label="List view" style={p.view ? { background: 'var(--mat)' } : undefined}><List size={16} /></Link>
            </div>
          </div>
          <Suspense key={link(p, {})} fallback={<CardSkeletons />}><Results p={p} /></Suspense>
        </div>
      </div>
    </div>
  );
}
