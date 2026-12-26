'use client';
import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

type S = { label: string; kind: string; href: string };

/** A GET form (works without JavaScript) with an ARIA combobox of suggestions. */
export function SearchBar({ initial = '', hidden = {}, autoFocus = false }: { initial?: string; hidden?: Record<string, string>; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<S[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const router = useRouter();
  const id = useId();

  useEffect(() => {
    if (!open || q.trim().length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: ctl.signal }).then((r) => r.json()).then((d) => { setItems(d); setActive(-1); }).catch(() => {});
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, open]);

  const shown = open && q.trim().length >= 2 && items.length > 0;
  const go = (s: S) => { setOpen(false); router.push(s.href); };

  return (
    <form action="/explore" role="search" className="relative flex w-full gap-2" onSubmit={() => setOpen(false)} id="search">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="relative min-w-0 flex-1">
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input name="q" type="search" value={q} autoFocus={autoFocus} autoComplete="off" maxLength={120} className="input !pl-10" placeholder="Search a topic, course code or title"
          aria-label="Search notes" role="combobox" aria-expanded={shown} aria-controls={id} aria-autocomplete="list" aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (!shown) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % items.length); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active <= 0 ? items.length : active) - 1); }
            if (e.key === 'Enter' && active >= 0) { e.preventDefault(); go(items[active]); }
          }} />
        <ul id={id} role="listbox" aria-label="Suggestions" hidden={!shown} className="menu-panel !left-0 !block">
          {items.map((s, i) => (
            <li key={s.href} id={`${id}-${i}`} role="option" aria-selected={i === active} className={`flex cursor-pointer justify-between gap-3 rounded px-3 py-2.5 hover:bg-mat ${i === active ? 'bg-mat' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); go(s); }}>
              <span className="truncate">{s.label}</span><span className="muted small">{s.kind}</span>
            </li>
          ))}
        </ul>
      </div>
      <button type="submit" className="btn btn-primary">Search</button>
    </form>
  );
}
