import type { Metadata } from 'next';
import Link from 'next/link';
import { requestReset } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/forms';
import { AuthShell, Field } from '@/components/auth-shell';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } };

export default function Forgot() {
  return (
    <AuthShell title="Reset your password" intro="We’ll email you a link to choose a new one.">
      <ActionForm action={requestReset}>
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Submit>Send reset link</Submit>
        <p className="small"><Link href="/sign-in">Back to sign in</Link></p>
      </ActionForm>
    </AuthShell>
  );
}
