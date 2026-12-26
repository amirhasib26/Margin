'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServer } from '@/lib/supabase/server';
import { env } from '@/lib/env';
import { safeNext } from '@/lib/format';
import { allow, visitorKey } from '@/lib/limit';
import { fail, str } from './util';
import type { FormState } from './types';

const email = z.email('Enter a valid email address.').max(200);
const password = z.string().min(8, 'Use at least 8 characters for your password.').max(72, 'That password is too long.');
const SLOW = 'Too many attempts. Wait a few minutes and try again.';

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const input = z.object({ name: z.string().min(2, 'Enter your full name.').max(100), email, password })
    .safeParse({ name: str(form, 'name'), email: str(form, 'email'), password: String(form.get('password') ?? '') });
  if (!input.success) return fail(input.error, form);
  if (!(await allow(`signup:${await visitorKey()}`, 10, 3600))) return fail(SLOW, form);
  const db = await supabaseServer();
  const { error } = await db.auth.signUp({
    email: input.data.email, password: input.data.password,
    options: { data: { full_name: input.data.name }, emailRedirectTo: `${env.siteUrl}/auth/confirm` },
  });
  if (error) return fail(error.code === 'weak_password' ? 'Choose a stronger password.' : 'We could not create the account. Please try again shortly.', form);
  // The same answer whether or not the address already had an account.
  return { ok: `Check ${input.data.email} for a confirmation link. Open it to finish setting up your account.` };
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const address = str(form, 'email').toLowerCase();
  if (!(await allow(`signin:${await visitorKey()}:${address}`, 8, 600))) return fail(SLOW, form);
  const db = await supabaseServer();
  const { error } = await db.auth.signInWithPassword({ email: address, password: String(form.get('password') ?? '') });
  if (error) return fail(error.code === 'email_not_confirmed' ? 'Confirm your email address first. Check your inbox for the link.' : 'That email and password don’t match.', form);
  revalidatePath('/', 'layout');
  redirect(safeNext(form.get('next')));
}

export async function signOut() {
  const db = await supabaseServer();
  await db.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/');
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const parsed = email.safeParse(str(form, 'email'));
  if (!parsed.success) return fail(parsed.error, form);
  if (!(await allow(`reset:${await visitorKey()}`, 5, 3600))) return fail(SLOW, form);
  const db = await supabaseServer();
  await db.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${env.siteUrl}/auth/confirm` });
  return { ok: 'If that address has an account, a reset link is on its way.' };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = password.safeParse(String(form.get('password') ?? ''));
  if (!parsed.success) return fail(parsed.error);
  if (parsed.data !== String(form.get('confirm') ?? '')) return fail('The two passwords don’t match.');
  const db = await supabaseServer();
  const { error } = await db.auth.updateUser({ password: parsed.data });
  if (error) return fail(error.code === 'same_password' ? 'Choose a password you haven’t used before.' : 'Your reset link may have expired. Request a new one.');
  redirect('/dashboard?notice=password');
}

export async function confirmEmail(_: FormState, form: FormData): Promise<FormState> {
  const type = str(form, 'type') === 'recovery' ? 'recovery' as const : 'signup' as const;
  const db = await supabaseServer();
  const { error } = await db.auth.verifyOtp({ token_hash: str(form, 'token_hash'), type });
  if (error) return fail('This link has expired or was already used. Sign in, or request a new one.');
  revalidatePath('/', 'layout');
  redirect(type === 'recovery' ? '/reset-password' : '/dashboard?notice=welcome');
}
