'use server';
import { createHash, randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { PDFDocument } from 'pdf-lib';
import { z } from 'zod';
import { getViewer } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sniff } from '@/lib/filetype';
import { isUuid } from '@/lib/format';
import { allow } from '@/lib/limit';
import { DOC_TYPES, FILE_TYPES, LANGUAGES, MAX_FILE_BYTES, MAX_THUMB_BYTES, TERMS } from '@/lib/constants';
import { fail, str, fields } from './util';
import type { FormState } from './types';

async function uploader() {
  const viewer = await getViewer();
  if (!viewer) throw new Error('Sign in to upload.');
  if (viewer.suspended) throw new Error('Your account is suspended, so you can’t upload or edit notes.');
  return viewer;
}

/** Step 1 of an upload: a one-time URL inside the caller's own staging folder. */
export async function createUploadTicket(size: number, kind: 'file' | 'thumb') {
  try {
    const viewer = await uploader();
    const max = kind === 'file' ? MAX_FILE_BYTES : MAX_THUMB_BYTES;
    if (!Number.isFinite(size) || size <= 0 || size > max) return { error: `Files must be ${MAX_FILE_BYTES / 1024 / 1024} MB or smaller.` };
    if (!(await allow(`upload:${viewer.id}`, 40, 3600))) return { error: 'You have uploaded a lot in the last hour. Please wait a while.' };
    const storage = supabaseAdmin().storage.from('notes');
    // Clear this user's abandoned uploads older than a day.
    const { data: old } = await storage.list(`incoming/${viewer.id}`, { limit: 100 });
    const stale = (old ?? []).filter((o) => o.created_at && Date.now() - Date.parse(o.created_at) > 86_400_000);
    if (stale.length) await storage.remove(stale.map((o) => `incoming/${viewer.id}/${o.name}`));
    const path = `incoming/${viewer.id}/${randomUUID()}`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error) throw error;
    return { path, url: data.signedUrl };
  } catch (e) {
    console.error(e);
    return { error: e instanceof Error && /Sign in|suspended/.test(e.message) ? e.message : 'The upload could not be started.' };
  }
}

const meta = z.object({
  title: z.string().min(4, 'Give the note a title of at least 4 characters.').max(160, 'Keep the title under 160 characters.'),
  description: z.string().min(20, 'Describe the note in at least 20 characters.').max(4000),
  institution: z.uuid('Choose an institution.'),
  department: z.uuid('Choose a department.'),
  subject: z.uuid('Choose a subject.'),
  course_code: z.string().max(30, 'Course codes are at most 30 characters.'),
  course_name: z.string().max(160),
  year: z.coerce.number().int().min(1990, 'Enter the academic year, for example 2026.').max(2100),
  term: z.string().refine((t) => t in TERMS, 'Choose a semester or term.'),
  topic: z.string().min(2, 'Enter the main topic.').max(160),
  language: z.enum(Object.keys(LANGUAGES) as [string, ...string[]], 'Choose a language.'),
  doc_type: z.enum(Object.keys(DOC_TYPES) as [string, ...string[]], 'Choose a document type.'),
  visibility: z.enum(['public', 'unlisted', 'private'], 'Choose who can see it.'),
  tags: z.string().transform((s) => [...new Set(s.split(',').map((t) => t.trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean))])
    .pipe(z.array(z.string().min(2, 'Each tag needs at least 2 characters.').max(40)).min(1, 'Add at least one tag.').max(10, 'Use up to 10 tags.')),
}).refine((v) => v.course_code || v.course_name, 'Enter a course code or course name.');

function readMeta(form: FormData) {
  return meta.safeParse(Object.fromEntries(['title', 'description', 'institution', 'department', 'subject', 'course_code', 'course_name',
    'year', 'term', 'topic', 'language', 'doc_type', 'visibility', 'tags'].map((k) => [k, str(form, k)])));
}

async function courseId(v: z.infer<typeof meta>) {
  const db = supabaseAdmin();
  const code = v.course_code.toUpperCase();
  const name = v.course_name || code;
  const find = async () => {
    const { data } = await db.from('courses').select('id, code, name').eq('institution_id', v.institution).eq('subject_id', v.subject);
    return data?.find((c) => (code ? c.code.toUpperCase() === code : !c.code && c.name.toLowerCase() === name.toLowerCase()))?.id as string | undefined;
  };
  const existing = await find();
  if (existing) return existing;
  const { data, error } = await db.from('courses').insert({ institution_id: v.institution, subject_id: v.subject, code, name }).select('id').single();
  if (error) { const again = await find(); if (again) return again; throw error; }
  return data.id as string;
}

async function setTags(noteId: string, names: string[]) {
  const db = supabaseAdmin();
  await db.from('tags').upsert(names.map((name) => ({ name })), { onConflict: 'name', ignoreDuplicates: true });
  const { data: tags, error } = await db.from('tags').select('id').in('name', names);
  if (error) throw error;
  await db.from('note_tags').delete().eq('note_id', noteId);
  const res = await db.from('note_tags').insert(tags.map((t) => ({ note_id: noteId, tag_id: t.id })));
  if (res.error) throw res.error;
}

const row = (v: z.infer<typeof meta>, course: string) => ({
  title: v.title, description: v.description, institution_id: v.institution, department_id: v.department, subject_id: v.subject,
  course_id: course, academic_year: v.year, term: v.term, topic: v.topic, language: v.language, doc_type: v.doc_type, visibility: v.visibility,
});

/** Step 2: verify the staged bytes, then publish. Nothing the browser says about the file is trusted. */
export async function publishNote(form: FormData): Promise<FormState> {
  let viewer;
  try { viewer = await uploader(); } catch (e) { return { error: (e as Error).message }; }
  const parsed = readMeta(form);
  if (!parsed.success) return fail(parsed.error);
  if (form.get('rights') !== 'on') return fail('Confirm that you own this material or have permission to share it.');

  const own = new RegExp(`^incoming/${viewer.id}/[0-9a-f-]{36}$`);
  const path = str(form, 'path');
  const thumbPath = str(form, 'thumb_path');
  if (!own.test(path) || (thumbPath && !own.test(thumbPath))) return fail('Choose a file to upload.');

  const admin = supabaseAdmin();
  const storage = admin.storage.from('notes');
  const staged = [path, thumbPath].filter(Boolean);
  const moved: string[] = [];
  let noteId: string | undefined;
  try {
    const { data: blob, error } = await storage.download(path);
    if (error || !blob) return fail('The upload didn’t finish. Choose the file again.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mime = sniff(bytes);
    if (!mime || bytes.length > MAX_FILE_BYTES) {
      await storage.remove(staged);
      return fail(!mime ? 'That file isn’t a valid PDF, PNG, JPEG, WEBP, DOCX or PPTX.' : 'That file is larger than 25 MB.');
    }
    let pages: number | null = null;
    if (mime === 'application/pdf') {
      try { pages = (await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getPageCount() || null; }
      catch { await storage.remove(staged); return fail('That PDF appears to be damaged. Export it again and retry.'); }
    }
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const { data: dup } = await admin.from('note_files').select('note_id, notes!inner(owner_id)').eq('sha256', sha256).eq('notes.owner_id', viewer.id).limit(1);
    if (dup?.length) { await storage.remove(staged); return fail('You have already uploaded this exact file.'); }

    const v = parsed.data;
    const course = await courseId(v);
    const base = randomUUID();
    const finalPath = `files/${viewer.id}/${base}.${FILE_TYPES[mime].ext}`;
    const mv = await storage.move(path, finalPath);
    if (mv.error) throw mv.error;
    moved.push(finalPath);

    let finalThumb: string | null = null;
    if (thumbPath) {
      const t = await storage.download(thumbPath);
      const tb = t.data ? new Uint8Array(await t.data.arrayBuffer()) : null;
      const tm = tb && tb.length <= MAX_THUMB_BYTES ? sniff(tb) : null;
      if (tm?.startsWith('image/')) {
        const target = `thumbs/${viewer.id}/${base}.${FILE_TYPES[tm].ext}`;
        if (!(await storage.move(thumbPath, target)).error) { finalThumb = target; moved.push(target); }
      }
    }

    const inserted = await admin.from('notes').insert({
      ...row(v, course), owner_id: viewer.id, rights_confirmed: true, allow_download: form.get('allow_download') === 'on',
    }).select('id').single();
    if (inserted.error) throw inserted.error;
    noteId = inserted.data.id as string;

    const rawName = str(form, 'file_name').replace(/[^\p{L}\p{N} ._()-]/gu, '').replace(/\.[^.]*$/, '').slice(0, 100) || 'note';
    const file = await admin.from('note_files').insert({
      note_id: noteId, storage_path: finalPath, thumb_path: finalThumb, file_name: `${rawName}.${FILE_TYPES[mime].ext}`,
      mime_type: mime, size_bytes: bytes.length, page_count: pages, sha256,
    });
    if (file.error) throw file.error;
    await setTags(noteId, v.tags);
  } catch (e) {
    if (noteId) await admin.from('notes').delete().eq('id', noteId);
    await storage.remove([...staged, ...moved]);
    return fail(e);
  }
  revalidatePath('/', 'layout');
  redirect(`/notes/${noteId}?published=1`);
}

export async function updateNote(_: FormState, form: FormData): Promise<FormState> {
  let viewer;
  try { viewer = await uploader(); } catch (e) { return { error: (e as Error).message }; }
  const id = str(form, 'id');
  const parsed = readMeta(form);
  if (!parsed.success) return fail(parsed.error, form);
  const admin = supabaseAdmin();
  const { data: note } = isUuid(id) ? await admin.from('notes').select('owner_id').eq('id', id).single() : { data: null };
  if (note?.owner_id !== viewer.id) return fail('You can only edit your own notes.');
  try {
    const course = await courseId(parsed.data);
    const { error } = await admin.from('notes').update({ ...row(parsed.data, course), allow_download: form.get('allow_download') === 'on' }).eq('id', id);
    if (error) throw error;
    await setTags(id, parsed.data.tags);
  } catch (e) { return fail(e, form); }
  revalidatePath('/', 'layout');
  return { ok: 'Changes saved.', fields: { ...fields(form) } };
}

/** Deletes the record and its stored files. Owner or admin only. */
export async function deleteNote(form: FormData) {
  const viewer = await getViewer();
  const id = str(form, 'id');
  if (!viewer || !isUuid(id)) redirect('/sign-in');
  const admin = supabaseAdmin();
  const { data: note } = await admin.from('notes').select('owner_id, title, note_files(storage_path, thumb_path)').eq('id', id).single();
  if (!note || (note.owner_id !== viewer.id && !viewer.isAdmin)) throw new Error('Not allowed');
  const files = [note.note_files].flat().flatMap((f) => (f ? [f.storage_path, f.thumb_path] : [])).filter(Boolean) as string[];
  const { error } = await admin.from('notes').delete().eq('id', id);
  if (error) throw error;
  if (files.length) await admin.storage.from('notes').remove(files);
  if (note.owner_id !== viewer.id) await admin.from('moderation_log').insert({ actor_id: viewer.id, action: 'note_deleted', target: id, detail: note.title });
  revalidatePath('/', 'layout');
  redirect(note.owner_id === viewer.id ? '/dashboard/notes?notice=deleted' : '/admin/notes');
}
