import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { env } from '../env';

/** Bypasses row level security. Only call after the caller's permission has been checked. */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(env.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
