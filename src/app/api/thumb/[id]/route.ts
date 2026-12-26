import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/format';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = new NextResponse(null, { status: 404 });
  if (!isUuid(id)) return missing;
  const db = await supabaseServer();
  const { data: ok } = await db.rpc('can_view_note_id', { p_id: id });
  if (!ok) return missing;
  const admin = supabaseAdmin();
  const { data: file } = await admin.from('note_files').select('thumb_path').eq('note_id', id).single();
  if (!file?.thumb_path) return missing;
  const { data } = await admin.storage.from('notes').download(file.thumb_path);
  if (!data) return missing;
  return new NextResponse(data, { headers: { 'content-type': data.type || 'image/webp', 'cache-control': 'private, max-age=300' } });
}
