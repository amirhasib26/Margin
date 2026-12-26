import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { catalog } from '@/lib/notes';
import { isUuid } from '@/lib/format';
import { updateNote, deleteNote } from '@/actions/notes';
import { ActionForm, ConfirmButton, Submit } from '@/components/forms';
import { NoteFields } from '@/components/note-fields';
import { PageHead } from '@/components/ui';

export const metadata: Metadata = { title: 'Edit note', robots: { index: false } };

export default async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireViewer(`/notes/${id}/edit`);
  if (!isUuid(id)) notFound();
  const db = await supabaseServer();
  const { data: n } = await db.rpc('get_note', { p_id: id });
  if (!n || n.owner_id !== viewer.id) notFound();
  const values: Record<string, string> = {
    title: n.title, description: n.description, institution: n.institution_id, department: n.department_id, subject: n.subject_id, topic: n.topic,
    course_code: n.course.code, course_name: n.course.name === n.course.code ? '' : n.course.name, year: String(n.academic_year), term: n.term,
    language: n.language, doc_type: n.doc_type, tags: n.tags.join(', '), visibility: n.visibility, allow_download: String(n.allow_download),
  };
  return (
    <div className="wrap pb-10">
      <PageHead title="Edit note" actions={<Link className="btn" href={`/notes/${id}`}>View note</Link>}><p>To replace the file itself, delete this note and upload it again.</p></PageHead>
      <ActionForm action={updateNote} className="grid max-w-3xl gap-6">
        <input type="hidden" name="id" value={id} />
        <NoteFields catalog={await catalog()} values={values} />
        <div><Submit>Save changes</Submit></div>
      </ActionForm>
      <div className="panel mt-10 max-w-3xl">
        <h2 className="!text-xl">Delete this note</h2><p className="muted small mb-3">The file, its reviews and its discussion are removed for good.</p>
        <ConfirmButton action={deleteNote} values={{ id }} label="Delete note" question={`Delete “${n.title}” permanently?`} />
      </div>
    </div>
  );
}
