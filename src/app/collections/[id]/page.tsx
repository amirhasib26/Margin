import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { getViewer } from '@/lib/auth';
import { cardsByIds, type NoteCardData } from '@/lib/notes';
import { isUuid, plural } from '@/lib/format';
import { ActionForm, ConfirmButton, Modal, Submit } from '@/components/forms';
import { CollectionFields } from '@/components/collection-fields';
import { saveCollection, deleteCollection, removeFromCollection } from '@/actions/collections';
import { ShareButton } from '@/components/note-actions';
import { Empty, PageHead } from '@/components/ui';
import { NoteList } from '@/components/note-card';

type Col = { id: string; name: string; description: string; visibility: string; owner_id: string; owner_name: string; note_ids: string[] };
async function load(id: string) {
  if (!isUuid(id)) return null;
  const db = await supabaseServer();
  return (await db.rpc('get_collection', { p_id: id })).data as Col | null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const c = await load((await params).id);
  return c ? { title: c.name, description: c.description || `A collection by ${c.owner_name}.`, robots: c.visibility === 'public' ? undefined : { index: false, follow: false } } : { title: 'Not found', robots: { index: false } };
}

export default async function Collection({ params }: { params: Promise<{ id: string }> }) {
  const c = await load((await params).id);
  if (!c) notFound();
  const viewer = await getViewer();
  const own = viewer?.id === c.owner_id;
  // note_cards hides other people's unlisted notes from table reads, so an owner's saved unlisted notes are fetched by id.
  const listed = await cardsByIds(c.note_ids);
  const missing = c.note_ids.filter((id) => !listed.some((n) => n.id === id));
  const db = await supabaseServer();
  const extra = await Promise.all(missing.map(async (id) => (await db.rpc('get_note', { p_id: id })).data));
  return (
    <div className="wrap pb-10">
      <PageHead title={c.name} actions={
        <div className="flex flex-wrap items-center gap-2">
          {c.visibility !== 'private' && <ShareButton path={`/collections/${c.id}`} />}
          {own && <><Modal trigger="Edit" title="Edit collection"><ActionForm action={saveCollection}><CollectionFields values={c} /><Submit>Save changes</Submit></ActionForm></Modal>
            <ConfirmButton action={deleteCollection} values={{ id: c.id }} label="Delete collection" question="The collection is deleted. The notes themselves stay on MARGIN." /></>}
        </div>}>
        <p>{c.description}</p>
        <p className="small">By <Link href={`/u/${c.owner_id}`}>{c.owner_name}</Link>, {plural(listed.length + extra.filter(Boolean).length, 'note')} <span className="badge">{c.visibility}</span></p>
      </PageHead>
      {listed.length > 0 && <NoteList notes={listed as NoteCardData[]} />}
      {extra.filter(Boolean).length > 0 && <ul className="rows mt-6">{extra.filter(Boolean).map((n) => <li key={n.id} className="row"><Link href={`/notes/${n.id}`}>{n.title}</Link><span className="badge">{n.visibility}</span></li>)}</ul>}
      {!c.note_ids.length && <Empty title="This collection is empty" href={own ? '/explore' : undefined} action="Find notes">{own ? 'Open a note and choose “Add to collection”.' : 'Nothing here is available to view yet.'}</Empty>}
      {own && c.note_ids.length > 0 && (
        <section className="mt-10"><h2 className="!text-xl mb-2">Remove notes</h2>
          <ul className="rows">{[...listed, ...extra.filter(Boolean)].map((n) => (
            <li key={n.id} className="row"><span className="min-w-0 break-words">{n.title}</span>
              <form action={removeFromCollection}><input type="hidden" name="collection_id" value={c.id} /><input type="hidden" name="note_id" value={n.id} /><button className="btn btn-sm" type="submit" aria-label={`Remove ${n.title}`}>Remove</button></form></li>))}</ul></section>
      )}
    </div>
  );
}
