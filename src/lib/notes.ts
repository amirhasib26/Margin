import 'server-only';
import { supabaseServer } from './supabase/server';
import { getViewer } from './auth';

export type NoteCardData = {
  id: string; owner_id: string; title: string; topic: string; doc_type: string; language: string; visibility: string; status: string;
  academic_year: number; term: string; download_count: number; rating_avg: number; rating_count: number; created_at: string;
  owner_name: string; institution_name: string; subject_name: string; subject_slug: string; course_code: string; course_name: string;
  mime_type: string; page_count: number | null; has_thumb: boolean; saved: boolean;
};

/** Loads cards for the given ids, keeping their order and dropping any the viewer may not see. */
export async function cardsByIds(ids: string[]): Promise<NoteCardData[]> {
  if (!ids.length) return [];
  const db = await supabaseServer();
  const viewer = await getViewer();
  const [{ data: rows }, { data: facts }, saved] = await Promise.all([
    db.from('note_cards').select('*').in('id', ids),
    db.rpc('note_file_facts', { p_ids: ids }),
    viewer ? db.from('bookmarks').select('note_id').in('note_id', ids) : Promise.resolve({ data: [] as { note_id: string }[] }),
  ]);
  const byId = new Map((rows ?? []).map((r) => [r.id, r]));
  const fact = new Map(((facts ?? []) as { note_id: string; mime_type: string; page_count: number | null; has_thumb: boolean }[]).map((f) => [f.note_id, f]));
  const savedIds = new Set((saved.data ?? []).map((s) => s.note_id));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    return r ? [{ ...r, ...fact.get(id), saved: savedIds.has(id) } as NoteCardData] : [];
  });
}

export type SearchParams = {
  q?: string; institution?: string; department?: string; subject?: string; course?: string; year?: number; term?: string;
  type?: string; language?: string; sort?: string; page?: number; limit: number;
};

export async function searchNotes(p: SearchParams) {
  const db = await supabaseServer();
  const { data, error } = await db.rpc('search_notes', {
    p_q: p.q || null, p_institution: p.institution || null, p_department: p.department || null, p_subject: p.subject || null,
    p_course: p.course || null, p_year: p.year || null, p_term: p.term || null, p_doc_type: p.type || null,
    p_language: p.language || null, p_sort: p.sort || 'newest', p_limit: p.limit, p_offset: ((p.page ?? 1) - 1) * p.limit,
  });
  if (error) throw new Error('Search is unavailable right now.');
  const rows = (data ?? []) as { id: string; total: number }[];
  return { notes: await cardsByIds(rows.map((r) => r.id)), total: rows[0]?.total ?? 0 };
}

export async function catalog() {
  const db = await supabaseServer();
  const [i, d, s] = await Promise.all([
    db.from('institutions').select('id, name, slug, kind, city').order('name'),
    db.from('departments').select('id, name, slug').order('name'),
    db.from('subjects').select('id, name, slug, description').order('name'),
  ]);
  if (i.error || d.error || s.error) throw new Error('The catalogue could not be loaded.');
  return { institutions: i.data, departments: d.data, subjects: s.data };
}

export async function catalogCounts() {
  const db = await supabaseServer();
  const { data } = await db.rpc('catalog_counts');
  return new Map(((data ?? []) as { id: string; notes: number }[]).map((r) => [r.id, r.notes]));
}
