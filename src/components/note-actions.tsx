'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Check, FolderPlus, Link2 } from 'lucide-react';
import { setInCollection } from '@/actions/collections';
import { report } from '@/actions/social';
import { saveCollection } from '@/actions/collections';
import { REPORT_REASONS } from '@/lib/constants';
import { ActionForm, Modal, Submit } from './forms';
import { CollectionFields } from './collection-fields';

export function ShareButton({ path, label = 'Share link' }: { path: string; label?: string }) {
  const [msg, setMsg] = useState('');
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={async () => {
        const url = location.origin + path;
        try { await navigator.clipboard.writeText(url); setMsg('Link copied'); }
        catch { setMsg(url); }
        setTimeout(() => setMsg(''), 6000);
      }}>{msg === 'Link copied' ? <Check size={16} /> : <Link2 size={16} />}{msg === 'Link copied' ? msg : label}</button>
      <span role="status" className="small break-all">{msg && msg !== 'Link copied' ? msg : ''}</span>
    </>
  );
}

export function CollectionPicker({ noteId, collections }: { noteId: string; collections: { id: string; name: string; has: boolean }[] }) {
  const [state, setState] = useState(() => new Map(collections.map((c) => [c.id, c.has])));
  const [error, setError] = useState('');
  return (
    <Modal trigger={<><FolderPlus size={16} />Add to collection</>} title="Add to collection">
      {error && <p role="alert" className="alert alert-error">{error}</p>}
      {collections.length ? (
        <ul className="grid gap-3">
          {collections.map((c) => (
            <li key={c.id}><label className="check">
              <input type="checkbox" checked={state.get(c.id) ?? c.has} onChange={async (e) => {
                const on = e.target.checked;
                setState((m) => new Map(m).set(c.id, on)); setError('');
                const res = await setInCollection(c.id, noteId, on);
                if (res.error) { setState((m) => new Map(m).set(c.id, !on)); setError(res.error); }
              }} />{c.name}</label></li>
          ))}
        </ul>
      ) : <p className="muted">You have no collections yet. Make one below, then tick it.</p>}
      <details><summary className="cursor-pointer font-semibold">New collection</summary>
        <ActionForm action={saveCollection} className="mt-3 grid gap-3"><CollectionFields /><Submit>Create collection</Submit></ActionForm>
      </details>
      <Link href="/dashboard/collections" className="small">Manage collections</Link>
    </Modal>
  );
}

export function ReportButton({ target, kind, label = 'Report' }: { target: string; kind: 'note' | 'comment'; label?: string }) {
  return (
    <Modal trigger={label} title={`Report this ${kind}`} triggerClass="btn btn-sm btn-quiet">
      <ActionForm action={report} hideOnSuccess>
        <input type="hidden" name="target" value={target} /><input type="hidden" name="kind" value={kind} />
        <label className="field"><span className="label">Reason</span>
          <select className="input" name="reason" required defaultValue="">
            <option value="" disabled>Choose a reason</option>
            {Object.entries(REPORT_REASONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></label>
        <label className="field"><span className="label">Details</span><textarea className="input" name="details" maxLength={2000} placeholder="What should a moderator look at?" /></label>
        <Submit>Send report</Submit>
        <p className="hint">Rights holders without an account can use the <Link href="/copyright">copyright takedown form</Link>.</p>
      </ActionForm>
    </Modal>
  );
}
