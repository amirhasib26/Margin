import type { Metadata } from 'next';
import Link from 'next/link';
import { confirmEmail } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/forms';
import { AuthShell } from '@/components/auth-shell';

export const metadata: Metadata = { title: 'Confirm', robots: { index: false } };

// A button press (not the page load) uses the token, so email link scanners can't burn it.
export default async function Confirm({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash, type } = await searchParams;
  const recovery = type === 'recovery';
  return (
    <AuthShell title={recovery ? 'Reset your password' : 'Confirm your email'} intro={token_hash ? 'One click and you’re done.' : 'This link is incomplete.'}>
      {token_hash ? (
        <ActionForm action={confirmEmail}>
          <input type="hidden" name="token_hash" value={token_hash} /><input type="hidden" name="type" value={recovery ? 'recovery' : 'signup'} />
          <Submit>{recovery ? 'Continue' : 'Confirm my email'}</Submit>
        </ActionForm>
      ) : <p><Link href="/sign-in">Go to sign in</Link></p>}
    </AuthShell>
  );
}
