import 'server-only';
import { ZodError } from 'zod';
import type { FormState } from './types';

export const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const fields = (f: FormData) =>
  Object.fromEntries([...f.entries()].filter(([k, v]) => typeof v === 'string' && !/password|\$ACTION/i.test(k)) as [string, string][]);
export function fail(error: unknown, f?: FormData): FormState {
  const message = error instanceof ZodError ? error.issues[0].message : typeof error === 'string' ? error : 'Something went wrong. Please try again.';
  if (typeof error !== 'string' && !(error instanceof ZodError)) console.error(error);
  return { error: message, fields: f ? fields(f) : undefined };
}
export function friendly(message: string) {
  if (message.includes('RATE_LIMITED')) return 'You have done that many times in the last hour. Please wait a while.';
  if (message.includes('duplicate key')) return 'That already exists.';
  if (message.includes('row-level security')) return 'You are not allowed to do that.';
  console.error(message);
  return 'Something went wrong. Please try again.';
}
