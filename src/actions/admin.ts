'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { isUuid, slugify } from '@/lib/format';
import { fail, str, friendly } from './util';
import type { FormState } from './types';

// requireAdmin() guards the action; the database functions and policies check again.
async function admin() {
  const viewer = await requireAdmin();
  return { viewer, db: await supabaseServer() };
}
const done = () => revalidatePath('/', 'layout');

export async function setUser(form: FormData) {
  const { db } = await admin();
  const { error } = await db.rpc('admin_set_user', { p_user: str(form, 'id'), p_role: str(form, 'role'), p_suspended: str(form, 'suspended') === 'true' });
  if (error) throw new Error(error.message);
  done();
}

export async function setNoteStatus(form: FormData) {
  const { db } = await admin();
  const { error } = await db.rpc('admin_set_note_status', { p_note: str(form, 'id'), p_status: str(form, 'status'), p_reason: str(form, 'reason') });
  if (error) throw new Error(error.message);
  done();
}

export async function resolveReport(form: FormData) {
  const { db, viewer } = await admin();
  const id = str(form, 'id');
  const outcome = str(form, 'outcome');
  if (!isUuid(id)) return;
  const { data: r } = await db.from('reports').select('note_id, comment_id').eq('id', id).single();
  if (!r) return;
  if (outcome === 'remove') {
    if (r.note_id) await db.rpc('admin_set_note_status', { p_note: r.note_id, p_status: 'removed', p_reason: 'Upheld report' });
    else await db.from('comments').delete().eq('id', r.comment_id);
  }
  await db.from('reports').update({ status: outcome === 'dismiss' ? 'dismissed' : 'resolved', resolution: outcome, resolved_at: new Date().toISOString() }).eq('id', id);
  console.info(`report ${id} ${outcome} by ${viewer.id}`);
  done();
}

export async function setMessageHandled(form: FormData) {
  const { db } = await admin();
  await db.from('contact_messages').update({ handled: true }).eq('id', str(form, 'id'));
  done();
}

const TABLES = ['institutions', 'departments', 'subjects'] as const;
export async function saveCatalogItem(_: FormState, form: FormData): Promise<FormState> {
  const { db } = await admin();
  const table = TABLES.find((t) => t === str(form, 'table'));
  const name = str(form, 'name');
  const id = str(form, 'id');
  if (!table || name.length < 2) return fail('Enter a name.', form);
  const extra = table === 'institutions' ? { kind: str(form, 'kind') || 'university', city: str(form, 'city') || null }
    : table === 'subjects' ? { description: str(form, 'description') } : {};
  // Slugs stay fixed on rename so existing links keep working.
  const { error } = id
    ? await db.from(table).update({ name, ...extra }).eq('id', id)
    : await db.from(table).insert({ name, slug: slugify(name) || crypto.randomUUID().slice(0, 8), ...extra });
  if (error) return fail(friendly(error.message), form);
  done();
  return { ok: 'Saved.' };
}

export async function deleteCatalogItem(_: FormState, form: FormData): Promise<FormState> {
  const { db } = await admin();
  const table = TABLES.find((t) => t === str(form, 'table'));
  if (!table) return fail('Unknown list.');
  const { error } = await db.from(table).delete().eq('id', str(form, 'id'));
  if (error) return fail('This is used by existing notes or courses, so it can’t be deleted.');
  done();
  return { ok: 'Deleted.' };
}
