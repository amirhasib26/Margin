import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/auth';
import { signUp } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/forms';
import { AuthShell, Field } from '@/components/auth-shell';

export const metadata: Metadata = { title: 'Get started', description: 'Create a free MARGIN account.' };

export default async function SignUp() {
  if (await getViewer()) redirect('/dashboard');
  return (
    <AuthShell title="Get started" intro="Create a free account to share, save and organize notes.">
      <ActionForm action={signUp} hideOnSuccess>
        <Field label="Full name" name="name" required minLength={2} maxLength={100} autoComplete="name" />
        <Field label="Email" name="email" type="email" required autoComplete="email" hint="Never shown on your profile." />
        <Field label="Password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" hint="At least 8 characters." />
        <label className="check"><input type="checkbox" required /><span>I agree to the <Link href="/terms">terms</Link> and have read the <Link href="/privacy">privacy notice</Link>.</span></label>
        <Submit>Create account</Submit>
        <p className="small">Already have an account? <Link href="/sign-in">Sign in</Link></p>
      </ActionForm>
    </AuthShell>
  );
}
