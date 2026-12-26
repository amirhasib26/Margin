'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Survives the remount after each filter change; resets on a full reload.
let rememberOpen = false;

/** Plain GET form that applies on change when JavaScript is available; collapses on small screens. */
export function FilterForm({ children, active }: { children: React.ReactNode; active: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(() => (typeof window === 'undefined' ? false : rememberOpen));
  const apply = (form: HTMLFormElement) => {
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (v) q.set(k, String(v));
    router.push(`/explore?${q}`, { scroll: false });
  };
  return (
    <>
      <button type="button" className="btn w-full lg:!hidden" aria-expanded={open} aria-controls="filters"
        onClick={() => { rememberOpen = !open; setOpen(!open); }}>
        Filters and sorting{active ? ` (${active})` : ''}
      </button>
      <form id="filters" action="/explore" className={`mt-3 gap-3 lg:!mt-0 lg:!grid ${open ? 'grid' : 'hidden'}`}
        onChange={(e) => apply(e.currentTarget)} onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget); }}>
        {children}
      </form>
    </>
  );
}
