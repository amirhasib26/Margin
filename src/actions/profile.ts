'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sniff } from '@/lib/filetype';
import { MAX_AVATAR_BYTES } from '@/lib/constants';
import { fail, str, friendly, fields } from './util';
import type { FormState } from './types';

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) return fail('Sign in first.');
  const optional = z.union([z.uuid(), z.literal('')]).transform((v) => v || null);
  const parsed = z.object({
    full_name: z.string().min(2, 'Enter your full name.').max(100), bio: z.string().max(600, 'Keep your biography under 600 characters.'),
    institution_id: optional, department_id: optional, academic_year: z.string().max(40),
    interests: z.string().transform((s) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))])
      .pipe(z.array(z.string().max(40, 'Keep each interest short.')).max(12, 'List up to 12 interests.')),
  }).safeParse(Object.fromEntries(['full_name', 'bio', 'institution_id', 'department_id', 'academic_year', 'interests'].map((k) => [k, str(form, k)])));
  if (!parsed.success) return fail(parsed.error, form);

  const file = form.get('avatar');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_AVATAR_BYTES) return fail('Profile pictures must be 2 MB or smaller.', form);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = sniff(bytes);
    if (!mime?.startsWith('image/')) return fail('Use a PNG, JPEG or WEBP picture.', form);
    const admin = supabaseAdmin();
    const path = `${viewer.id}/avatar`;
    const up = await admin.storage.from('avatars').upload(path, bytes, { contentType: mime, upsert: true });
    if (up.error) return fail(up.error, form);
    await admin.from('profiles').update({ avatar_path: path }).eq('id', viewer.id);
  }
  const db = await supabaseServer();
  const { error } = await db.from('profiles').update(parsed.data).eq('id', viewer.id);
  if (error) return fail(friendly(error.message), form);
  revalidatePath('/', 'layout');
  return { ok: 'Profile saved.', fields: fields(form) };
}
