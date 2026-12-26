import Link from 'next/link';

export function Avatar({ id, name, has, size = 40 }: { id: string; name: string; has?: boolean; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  return has
    ? <img src={`/api/avatar/${id}`} alt="" width={size} height={size} style={style} className="rounded-full object-cover" />
    : <span aria-hidden="true" style={style} className="inline-grid shrink-0 place-items-center rounded-full bg-mat font-bold">{[...name][0]?.toUpperCase()}</span>;
}

export function Empty({ title, children, href, action }: { title: string; children: React.ReactNode; href?: string; action?: string }) {
  return (
    <div className="empty">
      <h3>{title}</h3><p>{children}</p>
      {href && <Link href={href} className="btn btn-primary mt-1">{action}</Link>}
    </div>
  );
}

export function PageHead({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="page-head flex flex-wrap items-end justify-between gap-4">
      <div><h1>{title}</h1>{children && <div className="lede mt-2">{children}</div>}</div>
      {actions}
    </div>
  );
}

export function Stars({ value, count }: { value: number; count: number }) {
  if (!count) return <span>No ratings yet</span>;
  return <span aria-label={`Rated ${Number(value).toFixed(1)} out of 5 from ${count} reviews`}><span aria-hidden="true" style={{ color: 'var(--amber-text)' }}>★</span> {Number(value).toFixed(1)} ({count})</span>;
}

export function Pagination({ page, total, size, href }: { page: number; total: number; size: number; href: (p: number) => string }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-3">
      {page > 1 ? <Link className="btn btn-sm" href={href(page - 1)}>Previous</Link> : <span className="btn btn-sm opacity-40">Previous</span>}
      <span className="small muted">Page {page} of {pages}</span>
      {page < pages ? <Link className="btn btn-sm" href={href(page + 1)}>Next</Link> : <span className="btn btn-sm opacity-40">Next</span>}
    </nav>
  );
}

export function CardSkeletons({ n = 6 }: { n?: number }) {
  return (
    <div className="note-grid" role="status" aria-label="Loading notes">
      {Array.from({ length: n }, (_, i) => <div key={i} className="grid gap-2"><div className="skeleton aspect-[16/11]" /><div className="skeleton h-5 w-4/5" /><div className="skeleton h-4 w-1/2" /></div>)}
    </div>
  );
}
