'use client';
import { useEffect, useRef, useState } from 'react';
import { createUploadTicket, publishNote } from '@/actions/notes';
import { ACCEPT, MAX_FILE_BYTES } from '@/lib/constants';
import { fmtBytes } from '@/lib/format';
import { NoteFields, type Catalog } from './note-fields';

function put(url: string, body: Blob, type: string, onProgress: (p: number) => void, hold?: (x: XMLHttpRequest) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    hold?.(x);
    x.open('PUT', url);
    x.setRequestHeader('content-type', type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(x.status === 413 ? 'That file is too large.' : 'The storage service refused this file. Check its type and size.')));
    x.onerror = () => reject(new Error('The upload was interrupted. Check your connection and try again.'));
    x.onabort = () => reject(new Error('Upload cancelled.'));
    x.send(body);
  });
}

const MIME: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/** Draws a small preview of page one (PDF) or of the picture itself. Failure just means no thumbnail. */
async function thumbnail(file: File, mime: string): Promise<Blob | null> {
  try {
    const canvas = document.createElement('canvas');
    const W = 480;
    if (mime === 'application/pdf') {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
      const page = await (await task.promise).getPage(1);
      const viewport = page.getViewport({ scale: W / page.getViewport({ scale: 1 }).width });
      canvas.width = W; canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      void task.destroy();
    } else if (mime.startsWith('image/')) {
      const img = await createImageBitmap(file);
      canvas.width = W; canvas.height = Math.min((img.height / img.width) * W, W * 1.5);
      canvas.getContext('2d')!.drawImage(img, 0, 0, W, (img.height / img.width) * W);
    } else return null;
    return await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.8));
  } catch { return null; }
}

export function UploadForm({ catalog, defaults }: { catalog: Catalog; defaults: Record<string, string> }) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const xhr = useRef<XMLHttpRequest | null>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const busy = stage !== '';

  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const choose = (f: File | null) => {
    setError(''); setProgress(null);
    if (f && f.size > MAX_FILE_BYTES) { setError(`That file is ${fmtBytes(f.size)}. The limit is ${fmtBytes(MAX_FILE_BYTES)}.`); f = null; }
    if (f && !MIME[f.name.split('.').pop()?.toLowerCase() ?? '']) { setError('Choose a PDF, PNG, JPEG, WEBP, DOCX or PPTX file.'); f = null; }
    setFile(f);
  };

  // Submitted with onSubmit (not a form action) so the form is never reset after an error.
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    // A file picked before the page finished loading never fired onChange, so read the input too.
    const picked = form.get('file');
    const chosen = file ?? (picked instanceof File && picked.size > 0 ? picked : null);
    form.delete('file');
    setError('');
    if (!chosen) return setError('Choose a file to upload.');
    if (chosen.size > MAX_FILE_BYTES) return setError(`That file is larger than ${fmtBytes(MAX_FILE_BYTES)}.`);
    if (!MIME[chosen.name.split('.').pop()?.toLowerCase() ?? '']) return setError('Choose a PDF, PNG, JPEG, WEBP, DOCX or PPTX file.');
    const mime = MIME[chosen.name.split('.').pop()!.toLowerCase()];
    try {
      setStage('Uploading'); setProgress(0);
      const ticket = await createUploadTicket(chosen.size, 'file');
      if (!ticket.url) throw new Error(ticket.error);
      await put(ticket.url, chosen, mime, setProgress, (x) => { xhr.current = x; });
      form.set('path', ticket.path!); form.set('file_name', chosen.name);
      setStage('Making a preview');
      const thumb = await thumbnail(chosen, mime);
      if (thumb) {
        const t = await createUploadTicket(thumb.size, 'thumb');
        if (t.url) await put(t.url, thumb, thumb.type, () => {}).then(() => form.set('thumb_path', t.path!)).catch(() => {});
      }
      setStage('Checking the file and publishing');
      const result = await publishNote(form); // redirects on success
      if (result?.error) { setError(result.error); setStage(''); setProgress(null); }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The upload failed.'); setStage(''); setProgress(null);
    }
  };

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-6">
      {error && <p ref={alert} tabIndex={-1} role="alert" className="alert alert-error">{error}</p>}
      <div className="panel grid gap-3" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) choose(e.dataTransfer.files[0] ?? null); }}>
        <label className="field"><span className="label">File</span>
          <input type="file" name="file" accept={ACCEPT} disabled={busy} className="input !py-2" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
          <span className="hint">PDF works best. PNG, JPEG, WEBP, DOCX and PPTX are also accepted, up to {fmtBytes(MAX_FILE_BYTES)}. You can also drop a file here.</span></label>
        {file && <p className="small">Selected: <strong className="break-all">{file.name}</strong> ({fmtBytes(file.size)})</p>}
      </div>
      <NoteFields catalog={catalog} values={defaults} />
      <label className="check"><input type="checkbox" name="rights" required /><span>I own this material or have permission to share it. I understand it can be removed and my account suspended if it isn’t.</span></label>
      {busy && (
        <div role="status" className="grid gap-1">
          <p className="small font-semibold">{stage}{stage === 'Uploading' && progress !== null ? ` ${progress}%` : '…'}</p>
          <progress max={100} value={stage === 'Uploading' ? progress ?? 0 : undefined} className="w-full accent-[#e5a94b]" aria-label="Upload progress" />
        </div>
      )}
      <div className="flex gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>Publish note</button>
        {stage === 'Uploading' && <button type="button" className="btn" onClick={() => xhr.current?.abort()}>Cancel upload</button>}
      </div>
    </form>
  );
}
