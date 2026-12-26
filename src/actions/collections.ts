'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { isUuid } from '@/lib/format';
import { fail, str, friendly } from './util';
import type { FormState } from './types';

const schema = z.object({
  name: z.string().min(1, 'Name the collection.').max(80, 'Keep the name under 80 characters.'),
  description: z.string().max(400, 'Keep the description under 400 characters.'),
  visibility: z.enum(['public', 'unlisted', 'private']),
});

export async function saveCollection(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) return fail('Sign in to make collections.');
  const parsed = schema.safeParse({ name: str(form, 'name'), description: str(form, 'description'), visibility: str(form, 'visibility') || 'private' });
  if (!parsed.success) return fail(parsed.error, form);
  const db = await supabaseServer();
  const id = str(form, 'id');
  if (id) {
    if (!isUuid(id)) return fail('Unknown collection.');
    const { data, error } = await db.from('collections').update({ ...parsed.data, updated_at: new Date().toISOString() }).eq('id', id).eq('owner_id', viewer.id).select('id');
    if (error || !data.length) return fail(error ? friendly(error.message) : 'You can only edit your own collections.', form);
    revalidatePath(`/collections/${id}`);
    revalidatePath('/dashboard/collections');
    return { ok: 'Collection updated.', fields: parsed.data };
  }
  const { error } = await db.from('collections').insert(parsed.data);
  if (error) return fail(friendly(error.message), form);
  revalidatePath('/dashboard/collections');
  return { ok: `Created “${parsed.data.name}”.` };
}

export async function deleteCollection(form: FormData) {
  const viewer = await getViewer();
  const id = str(form, 'id');
  if (!viewer || !isUuid(id)) return;
  const db = await supabaseServer();
  await db.from('collections').delete().eq('id', id).eq('owner_id', viewer.id);
  revalidatePath('/dashboard/collections');
  redirect('/dashboard/collections');
}

export async function setInCollection(collectionId: string, noteId: string, on: boolean): Promise<{ error?: string }> {
  if (!(await getViewer()) || !isUuid(collectionId) || !isUuid(noteId)) return { error: 'Sign in to use collections.' };
  const db = await supabaseServer();
  const { error } = on
    ? await db.from('collection_notes').insert({ collection_id: collectionId, note_id: noteId })
    : await db.from('collection_notes').delete().eq('collection_id', collectionId).eq('note_id', noteId);
  if (error && !error.message.includes('duplicate')) return { error: friendly(error.message) };
  revalidatePath(`/collections/${collectionId}`);
  return {};
}

export async function removeFromCollection(form: FormData) {
  await setInCollection(str(form, 'collection_id'), str(form, 'note_id'), false);
}
