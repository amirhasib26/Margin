import Link from 'next/link';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { plural } from '@/lib/format';
import { ActionForm, Modal, Submit } from '@/components/forms';
import { CollectionFields } from '@/components/collection-fields';
import { saveCollection } from '@/actions/collections';
import { Empty } from '@/components/ui';

export default async function Collections() {
  const viewer = await requireViewer('/dashboard/collections');
  const db = await supabaseServer();
  const { data } = await db.from('collections').select('id, name, description, visibility, collection_notes(note_id)').eq('owner_id', viewer.id).order('updated_at', { ascending: false });
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1>My collections</h1>
        <Modal trigger="New collection" title="New collection" triggerClass="btn btn-primary"><ActionForm action={saveCollection}><CollectionFields /><Submit>Create collection</Submit></ActionForm></Modal></div>
      {data?.length ? <div className="tiles">{data.map((c) => (
        <Link key={c.id} href={`/collections/${c.id}`} className="tile"><h2 className="!text-xl break-words">{c.name}</h2><p className="small muted">{c.description}</p><p className="small">{plural(c.collection_notes.length, 'note')} <span className="badge">{c.visibility}</span></p></Link>))}</div>
        : <Empty title="No collections yet">Group notes by semester, course or exam. For example, “Semester 1 preparation”.</Empty>}
    </div>
  );
}
