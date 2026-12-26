'use client';
import { useActionState, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import type { FormState } from '@/actions/types';

export function Submit({ children, className = 'btn btn-primary' }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending} aria-busy={pending}>{pending ? 'Working…' : children}</button>;
}

/** Runs a server action, shows its result, and keeps what the user typed when it fails. */
export function ActionForm({ action, children, className = 'grid gap-4', hideOnSuccess = false }: {
  action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode; className?: string; hideOnSuccess?: boolean;
}) {
  const [state, run] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  if (hideOnSuccess && state?.ok) return <p className="alert alert-ok" role="status">{state.ok}</p>;
  return (
    <form ref={form} action={run} className={className} onReset={(e) => {
      // React resets forms after an action; restore the submitted values instead of clearing them.
      if (!state?.fields) return;
      e.preventDefault();
      for (const [name, value] of Object.entries(state.fields)) {
        const el = form.current?.elements.namedItem(name);
        if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'file' || el.type === 'hidden')) continue;
        if (el && 'value' in el) (el as unknown as { value: string }).value = value;
      }
    }}>
      {state?.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      {state?.ok && <p className="alert alert-ok" role="status">{state.ok}</p>}
      {children}
    </form>
  );
}

export function Modal({ trigger, title, children, triggerClass = 'btn btn-sm' }: { trigger: React.ReactNode; title: string; children: React.ReactNode; triggerClass?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={triggerClass} aria-haspopup="dialog" onClick={() => { setOpen(true); ref.current?.showModal(); }}>{trigger}</button>
      <dialog ref={ref} aria-label={title} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
        {open && (
          <div className="grid gap-4">
            <div className="flex items-start justify-between gap-3"><h2 className="!text-2xl">{title}</h2>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => ref.current?.close()}>Close</button></div>
            {children}
          </div>
        )}
      </dialog>
    </>
  );
}

/** A button that asks before running a destructive server action. */
export function ConfirmButton({ action, values, label, question, className = 'btn btn-sm btn-danger' }: {
  action: (f: FormData) => Promise<unknown>; values: Record<string, string>; label: string; question: string; className?: string;
}) {
  return (
    <Modal trigger={label} title={label} triggerClass={className}>
      <p>{question}</p>
      <form action={async (f) => { await action(f); }}>
        {Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <Submit className="btn btn-primary">Yes, {label.toLowerCase()}</Submit>
      </form>
    </Modal>
  );
}
