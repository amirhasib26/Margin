'use client';
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap section"><div className="empty"><h1>Something went wrong</h1><p>We couldn’t load this page. Your work elsewhere is safe.</p>
      <button type="button" className="btn btn-primary" onClick={reset}>Try again</button></div></div>
  );
}
