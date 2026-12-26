'use server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { allow, visitorKey } from '@/lib/limit';
import { fail, str } from './util';
import type { FormState } from './types';

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  if (str(form, 'website')) return { ok: 'Thanks. Your message has been received.' }; // honeypot
  const parsed = z.object({
    name: z.string().min(1, 'Enter your name.').max(100), email: z.email('Enter a valid email address.'),
    topic: z.enum(['general', 'copyright', 'privacy', 'account']), message: z.string().min(10, 'Write at least 10 characters.').max(4000),
  }).safeParse({ name: str(form, 'name'), email: str(form, 'email'), topic: str(form, 'topic'), message: str(form, 'message') });
  if (!parsed.success) return fail(parsed.error, form);
  if (!(await allow(`contact:${await visitorKey()}`, 5, 3600))) return fail('Too many messages. Please try again later.', form);
  const { error } = await supabaseAdmin().from('contact_messages').insert(parsed.data);
  if (error) return fail(error, form);
  return { ok: 'Thanks. Your message has been received, and we’ll reply to the address you gave.' };
}
