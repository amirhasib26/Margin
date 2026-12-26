import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';

// Uses the anonymous key, so row level security guarantees only public notes can appear.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = createClient(env.url, env.anonKey, { auth: { persistSession: false } });
  const [notes, subjects, institutions] = await Promise.all([
    db.from('notes').select('id, updated_at').eq('visibility', 'public').eq('status', 'published').order('created_at', { ascending: false }).limit(5000),
    db.from('subjects').select('slug'), db.from('institutions').select('slug'),
  ]);
  return [
    ...['', '/explore', '/subjects', '/institutions', '/community', '/about', '/contact', '/privacy', '/terms', '/copyright'].map((p) => ({ url: env.siteUrl + p })),
    ...(subjects.data ?? []).map((s) => ({ url: `${env.siteUrl}/subjects/${s.slug}` })),
    ...(institutions.data ?? []).map((s) => ({ url: `${env.siteUrl}/institutions/${s.slug}` })),
    ...(notes.data ?? []).map((n) => ({ url: `${env.siteUrl}/notes/${n.id}`, lastModified: n.updated_at })),
  ];
}
