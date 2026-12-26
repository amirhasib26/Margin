import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/format';
import { allow, visitorKey } from '@/lib/limit';

const deny = (status: number, message: string) => new NextResponse(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

/** The only way to a stored document: permission is checked, then a 60-second URL is issued. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return deny(404, 'Not found');
  const download = req.nextUrl.searchParams.get('download') === '1';
  const db = await supabaseServer();
  const { data: note } = await db.rpc('get_note', { p_id: id });
  if (!note) return deny(404, 'Not found');
  const viewer = await getViewer();
  const privileged = viewer?.id === note.owner_id || viewer?.isAdmin;
  if (download && !note.allow_download && !privileged) return deny(403, 'The contributor has turned downloads off for this note.');

  const visitor = await visitorKey();
  if (!(await allow(`file:${viewer?.id ?? visitor}`, 240, 3600))) return deny(429, 'Too many requests. Try again later.');
  const admin = supabaseAdmin();
  const { data: file } = await admin.from('note_files').select('storage_path, file_name').eq('note_id', id).single();
  if (!file) return deny(404, 'Not found');
  const { data, error } = await admin.storage.from('notes').createSignedUrl(file.storage_path, 60, download ? { download: file.file_name } : undefined);
  if (error) return deny(502, 'The file is unavailable right now.');
  if (download && viewer?.id !== note.owner_id) {
    await admin.rpc('record_download', { p_note: id, p_user: viewer?.id ?? null, p_visitor: viewer?.id ?? visitor });
  }
  const res = NextResponse.redirect(data.signedUrl, 302);
  res.headers.set('cache-control', 'private, no-store');
  res.headers.set('x-robots-tag', 'noindex');
  return res;
}
