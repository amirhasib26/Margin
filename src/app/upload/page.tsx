import type { Metadata } from 'next';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { catalog } from '@/lib/notes';
import { UploadForm } from '@/components/upload-form';
import { PageHead } from '@/components/ui';

export const metadata: Metadata = { title: 'Share your notes', robots: { index: false } };

export default async function Upload() {
  const viewer = await requireViewer('/upload');
  const db = await supabaseServer();
  const { data: p } = await db.from('profiles').select('institution_id, department_id').eq('id', viewer.id).single();
  return (
    <div className="wrap pb-10">
      <PageHead title="Share your notes"><p>Good labels are how classmates find your work. Every field helps.</p></PageHead>
      {viewer.suspended ? <p className="alert alert-error">Your account is suspended, so you can’t upload. Use the contact page if you think this is a mistake.</p>
        : <UploadForm catalog={await catalog()} defaults={{ institution: p?.institution_id ?? '', department: p?.department_id ?? '', year: String(new Date().getFullYear()), visibility: 'public' }} />}
    </div>
  );
}
