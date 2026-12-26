import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim();
  if (q.length < 2) return NextResponse.json([]);
  const db = await supabaseServer();
  const { data } = await db.rpc('search_suggestions', { p_q: q });
  return NextResponse.json(data ?? []);
}
