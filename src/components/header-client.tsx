'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const flip = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
  };
  return (
    <button type="button" className="btn btn-quiet btn-sm" onClick={flip} aria-label="Switch between light and dark theme">
      <Moon size={18} className="[[data-theme=dark]_&]:hidden" /><Sun size={18} className="hidden [[data-theme=dark]_&]:block" />
    </button>
  );
}

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = path === href || path.startsWith(`${href}/`);
  return <Link href={href} aria-current={active ? 'page' : undefined} className="rounded px-2.5 py-2 text-[0.93rem] no-underline hover:bg-mat aria-[current=page]:font-bold">{children}</Link>;
}

/** A <details> menu that closes on navigation, Escape and outside clicks. */
export function Menu({ label, trigger, children, className = '' }: { label: string; trigger: React.ReactNode; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { ref.current?.removeAttribute('open'); }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent) { if (e.key === 'Escape') { el.open = false; el.querySelector('summary')?.focus(); } }
      else if (!el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => { document.removeEventListener('keydown', close); document.removeEventListener('pointerdown', close); };
  }, []);
  return (
    <details ref={ref} className={`menu ${className}`}>
      <summary className="btn btn-quiet btn-sm" aria-label={label}>{trigger}</summary>
      <div className="menu-panel" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) ref.current?.removeAttribute('open'); }}>{children}</div>
    </details>
  );
}
