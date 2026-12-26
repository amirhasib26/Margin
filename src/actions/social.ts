'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { isUuid } from '@/lib/format';
import { fail, str, friendly } from './util';
import type { FormState } from './types';

// These run with the visitor's own session, so database policies make the final decision.
async function ctx() {
  const viewer = await getViewer();
  return viewer ? { viewer, db: await supabaseServer() } : null;
}
const SIGN_IN = 'Sign in to do that.';

export async function setBookmark(noteId: string, on: boolean): Promise<{ error?: string }> {
  const c = await ctx();
  if (!c) return { error: SIGN_IN };
  if (!isUuid(noteId)) return { error: 'Unknown note.' };
  const { error } = on ? await c.db.from('bookmarks').insert({ note_id: noteId }) : await c.db.from('bookmarks').delete().eq('note_id', noteId).eq('user_id', c.viewer.id);
  if (error && !error.message.includes('duplicate')) return { error: friendly(error.message) };
  revalidatePath('/dashboard/saved');
  return {};
}

export async function setFollow(userId: string, on: boolean): Promise<{ error?: string }> {
  const c = await ctx();
  if (!c) return { error: SIGN_IN };
  if (!isUuid(userId) || userId === c.viewer.id) return { error: 'You can’t follow that account.' };
  const { error } = on ? await c.db.from('follows').insert({ followee_id: userId }) : await c.db.from('follows').delete().eq('followee_id', userId).eq('follower_id', c.viewer.id);
  if (error && !error.message.includes('duplicate')) return { error: friendly(error.message) };
  revalidatePath(`/u/${userId}`);
  return {};
}

export async function saveReview(_: FormState, form: FormData): Promise<FormState> {
  const c = await ctx();
  if (!c) return fail(SIGN_IN);
  const noteId = str(form, 'note_id');
  const parsed = z.object({ rating: z.coerce.number('Choose a rating.').int().min(1, 'Choose a rating from 1 to 5.').max(5), body: z.string().max(1500, 'Keep reviews under 1500 characters.') })
    .safeParse({ rating: str(form, 'rating'), body: str(form, 'body') });
  if (!parsed.success) return fail(parsed.error, form);
  if (!isUuid(noteId)) return fail('Unknown note.');
  const existing = await c.db.from('reviews').update({ ...parsed.data, updated_at: new Date().toISOString() }).eq('note_id', noteId).eq('user_id', c.viewer.id).select('id');
  if (existing.error) return fail(friendly(existing.error.message), form);
  if (!existing.data.length) {
    const { error } = await c.db.from('reviews').insert({ note_id: noteId, ...parsed.data });
    if (error) return fail(friendly(error.message), form);
  }
  revalidatePath(`/notes/${noteId}`);
  return { ok: 'Your review is saved.' };
}

export async function postComment(_: FormState, form: FormData): Promise<FormState> {
  const c = await ctx();
  if (!c) return fail(SIGN_IN);
  const noteId = str(form, 'note_id');
  const parent = str(form, 'parent_id');
  const body = str(form, 'body');
  if (body.length < 2 || body.length > 1500) return fail('Write between 2 and 1500 characters.', form);
  if (!isUuid(noteId) || (parent && !isUuid(parent))) return fail('Unknown note.');
  const { error } = await c.db.from('comments').insert({ note_id: noteId, parent_id: parent || null, body });
  if (error) return fail(friendly(error.message), form);
  revalidatePath(`/notes/${noteId}`);
  return { ok: 'Posted.' };
}

export async function deleteFeedback(form: FormData) {
  const c = await ctx();
  const id = str(form, 'id');
  if (!c || !isUuid(id)) return;
  await c.db.from(str(form, 'kind') === 'review' ? 'reviews' : 'comments').delete().eq('id', id);
  revalidatePath('/notes/[id]', 'page');
  revalidatePath('/dashboard/reviews');
}

export async function report(_: FormState, form: FormData): Promise<FormState> {
  const c = await ctx();
  if (!c) return fail(SIGN_IN);
  const target = str(form, 'target');
  const reason = str(form, 'reason');
  const details = str(form, 'details').slice(0, 2000);
  if (!isUuid(target) || !['copyright', 'inappropriate', 'spam', 'wrong_info', 'other'].includes(reason)) return fail('Choose a reason.', form);
  const column = str(form, 'kind') === 'comment' ? 'comment_id' : 'note_id';
  const { error } = await c.db.from('reports').insert({ [column]: target, reason, details });
  if (error) return fail(error.message.includes('duplicate') ? 'You already reported this. A moderator will review it.' : friendly(error.message), form);
  return { ok: 'Report sent. A moderator will review it.' };
}

export async function markNotificationsRead() {
  const c = await ctx();
  if (!c) return;
  await c.db.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).eq('user_id', c.viewer.id);
  revalidatePath('/', 'layout');
}
