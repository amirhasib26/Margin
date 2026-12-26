'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function DashNav({ label, items }: { label: string; items: [string, string][] }) {
  const path = usePathname();
  return <nav aria-label={label} className="side-nav">{items.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? 'page' : undefined}>{l}</Link>)}</nav>;
}
