import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/auth';
import { signIn } from '@/actions/auth';
import { ActionForm, Submit } from '@/components/forms';
import { AuthShell, Field } from '@/components/auth-shell';
import { safeNext } from '@/lib/format';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);
  return (
    <AuthShell title="Sign in" intro="Pick up where you left off.">
      <ActionForm action={signIn}>
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Password" name="password" type="password" required autoComplete="current-password" />
        <Submit>Sign in</Submit>
        <p className="small flex flex-wrap justify-between gap-2"><Link href="/forgot-password">Forgot your password?</Link><Link href="/sign-up">Create an account</Link></p>
      </ActionForm>
    </AuthShell>
  );
}
