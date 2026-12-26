'use client';
import { useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { setBookmark, setFollow } from '@/actions/social';

function useToggle(initial: boolean, signedIn: boolean, run: (on: boolean) => Promise<{ error?: string }>) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const router = useRouter();
  const path = usePathname();
  const toggle = () => {
    if (!signedIn) return router.push(`/sign-in?next=${encodeURIComponent(path)}`);
    setOn(!on); setError('');
    start(async () => {
      const res = await run(!on).catch(() => ({ error: 'Check your connection and try again.' }));
      if (res.error) { setOn(on); setError(res.error); }
    });
  };
  return { on, error, pending, toggle };
}

export function BookmarkButton({ noteId, saved, signedIn, title, label }: { noteId: string; saved: boolean; signedIn: boolean; title: string; label?: boolean }) {
  const t = useToggle(saved, signedIn, (on) => setBookmark(noteId, on));
  return (
    <span className="above inline-flex items-center gap-2">
      <button type="button" className={`btn btn-sm ${label ? '' : 'btn-quiet'}`} aria-pressed={t.on} disabled={t.pending} onClick={t.toggle}
        aria-label={label ? undefined : `${t.on ? 'Remove from' : 'Add to'} saved notes: ${title}`}>
        {t.on ? <BookmarkCheck size={17} style={{ color: 'var(--amber-text)' }} /> : <Bookmark size={17} />}{label && (t.on ? 'Saved' : 'Save')}
      </button>
      {t.error && <span role="alert" className="small" style={{ color: 'var(--danger)' }}>{t.error}</span>}
    </span>
  );
}

export function FollowButton({ userId, following, signedIn }: { userId: string; following: boolean; signedIn: boolean }) {
  const t = useToggle(following, signedIn, (on) => setFollow(userId, on));
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" className={`btn btn-sm ${t.on ? '' : 'btn-primary'}`} aria-pressed={t.on} disabled={t.pending} onClick={t.toggle}>{t.on ? 'Following' : 'Follow'}</button>
      {t.error && <span role="alert" className="small" style={{ color: 'var(--danger)' }}>{t.error}</span>}
    </span>
  );
}
