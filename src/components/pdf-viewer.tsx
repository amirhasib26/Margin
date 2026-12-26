'use client';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

function Page({ doc, num, width, onVisible }: { doc: PDFDocumentProxy; num: number; width: number; onVisible: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    const el = box.current!;
    const root = el.closest('[data-scroller]');
    const load = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root, rootMargin: '600px 0px' });
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && onVisible(num), { root, rootMargin: '-45% 0px -45% 0px' });
    load.observe(el); seen.observe(el);
    return () => { load.disconnect(); seen.disconnect(); };
  }, [num, onVisible]);

  // Only pages near the viewport are drawn, so long documents stay light on phones.
  useEffect(() => {
    if (!near || !width) return;
    let task: { cancel: () => void; promise: Promise<void> } | undefined;
    let dead = false;
    doc.getPage(num).then((page) => {
      if (dead || !canvas.current) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (width / base.width) * dpr });
      canvas.current.width = viewport.width; canvas.current.height = viewport.height;
      task = page.render({ canvas: canvas.current, viewport });
      task.promise.catch(() => {});
    });
    return () => { dead = true; task?.cancel(); };
  }, [doc, num, width, near]);

  return (
    <div ref={box} data-page={num} style={{ width, height: width * ratio }} className="mx-auto bg-white shadow">
      {near && <canvas ref={canvas} role="img" aria-label={`Page ${num}`} style={{ width: '100%', height: '100%' }} />}
    </div>
  );
}

export function PdfViewer({ src, title }: { src: string; title: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState('');
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(0);
  const [current, setCurrent] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let dead = false;
    let destroy: (() => void) | undefined;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        // Fetch the whole file: the access link expires after a minute, too soon for range requests.
        const res = await fetch(src);
        if (!res.ok) throw new Error(String(res.status));
        const task = pdfjs.getDocument({ data: await res.arrayBuffer() });
        destroy = () => void task.destroy();
        const loaded = await task.promise;
        if (!dead) setDoc(loaded);
      } catch { if (!dead) setError('This document couldn’t be displayed. Refresh the page to try again.'); }
    })();
    return () => { dead = true; destroy?.(); };
  }, [src]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFit(Math.min(el.clientWidth - 24, 900)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const goTo = (n: number) => {
    if (!doc) return;
    const target = Math.min(Math.max(n, 1), doc.numPages);
    const el = scroller.current?.querySelector<HTMLElement>(`[data-page="${target}"]`);
    if (el && scroller.current) scroller.current.scrollTop = el.offsetTop - 12;
    setCurrent(target);
  };

  return (
    <div ref={shell} className="overflow-hidden rounded border border-line bg-mat">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-2 py-1.5">
        <div className="flex items-center gap-1">
          <button type="button" className="btn btn-sm" onClick={() => goTo(current - 1)} disabled={!doc || current <= 1} aria-label="Previous page">‹</button>
          <span className="small min-w-20 text-center" aria-live="polite">{doc ? `${current} of ${doc.numPages}` : 'Loading'}</span>
          <button type="button" className="btn btn-sm" onClick={() => goTo(current + 1)} disabled={!doc || current >= doc.numPages} aria-label="Next page">›</button>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out">−</button>
          <button type="button" className="btn btn-sm" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
          <button type="button" className="btn btn-sm" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))} aria-label="Zoom in">+</button>
          <button type="button" className="btn btn-sm" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : shell.current?.requestFullscreen?.())}>Full screen</button>
        </div>
      </div>
      <div ref={scroller} data-scroller tabIndex={0} aria-label={`Document: ${title}`} className="relative h-[75dvh] overflow-auto p-3">
        {error ? <p role="alert" className="alert alert-error">{error}</p>
          : !doc ? <div className="skeleton mx-auto h-full max-w-xl" role="status" aria-label="Loading document" />
          : <div className="grid gap-3" style={{ width: 'max-content', minWidth: '100%' }}>
              {Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} num={i + 1} width={fit * zoom} onVisible={setCurrent} />)}
            </div>}
      </div>
    </div>
  );
}
