import Link from 'next/link';
import { requireViewer } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { catalog } from '@/lib/notes';
import { updateProfile } from '@/actions/profile';
import { ActionForm, Submit } from '@/components/forms';
import { Avatar } from '@/components/ui';

export default async function Settings() {
  const viewer = await requireViewer('/dashboard/settings');
  const db = await supabaseServer();
  const [{ data: p }, cat] = await Promise.all([db.from('profiles').select('*').eq('id', viewer.id).single(), catalog()]);
  const select = (name: string, label: string, options: { id: string; name: string }[], value: string | null) => (
    <label className="field"><span className="label">{label}</span><select className="input" name={name} defaultValue={value ?? ''}><option value="">Not set</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
  );
  return (
    <div className="grid max-w-2xl gap-6">
      <h1>Profile settings</h1>
      <p className="muted">Everything here is public on <Link href={`/u/${viewer.id}`}>your profile</Link>. Your email ({viewer.email}) is not.</p>
      <ActionForm action={updateProfile}>
        <div className="flex items-center gap-4"><Avatar id={viewer.id} name={viewer.name} has={viewer.hasAvatar} size={64} />
          <label className="field flex-1"><span className="label">Profile picture</span><input className="input !py-2" type="file" name="avatar" accept="image/png,image/jpeg,image/webp" /><span className="hint">PNG, JPEG or WEBP, up to 2 MB.</span></label></div>
        <label className="field"><span className="label">Full name</span><input className="input" name="full_name" required minLength={2} maxLength={100} defaultValue={p.full_name} /></label>
        {select('institution_id', 'Institution', cat.institutions, p.institution_id)}
        {select('department_id', 'Department', cat.departments, p.department_id)}
        <label className="field"><span className="label">Academic year</span><input className="input" name="academic_year" maxLength={40} defaultValue={p.academic_year} placeholder="2nd year" /></label>
        <label className="field"><span className="label">Short biography</span><textarea className="input" name="bio" maxLength={600} defaultValue={p.bio} /></label>
        <label className="field"><span className="label">Academic interests</span><input className="input" name="interests" defaultValue={p.interests.join(', ')} /><span className="hint">Separate with commas, up to 12.</span></label>
        <div><Submit>Save profile</Submit></div>
      </ActionForm>
      <p className="small"><Link href="/forgot-password">Change your password</Link></p>
    </div>
  );
}
