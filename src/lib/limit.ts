import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { supabaseAdmin } from './supabase/admin';

/** A salted hash of the caller's address, so raw IPs are never stored. */
export async function visitorKey() {
  const h = await headers();
  const ip = h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
  return createHash('sha256').update(`${ip}|${process.env.SUPABASE_SERVICE_ROLE_KEY}`).digest('hex').slice(0, 32);
}

export async function allow(bucket: string, limit: number, windowSeconds: number) {
  const { data, error } = await supabaseAdmin().rpc('consume_rate_limit', { p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds });
  return !error && data === true;
}
