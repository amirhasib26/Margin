import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/format';

// Profile pictures are public by design, but the bucket itself stays closed.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = new NextResponse(null, { status: 404 });
  if (!isUuid(id)) return missing;
  const { data } = await supabaseAdmin().storage.from('avatars').download(`${id}/avatar`);
  if (!data) return missing;
  return new NextResponse(data, { headers: { 'content-type': data.type, 'cache-control': 'public, max-age=300' } });
}
