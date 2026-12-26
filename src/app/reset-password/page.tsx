import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/auth';
import { updatePassword } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/forms';
import { AuthShell, Field } from '@/components/auth-shell';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false } };

export default async function Reset() {
  if (!(await getViewer())) redirect('/forgot-password');
  return (
    <AuthShell title="Choose a new password" intro="At least 8 characters.">
      <ActionForm action={updatePassword}>
        <Field label="New password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        <Field label="Repeat it" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        <Submit>Save password</Submit>
      </ActionForm>
    </AuthShell>
  );
}
