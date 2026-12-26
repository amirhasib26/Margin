import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Download, Pencil } from 'lucide-react';
import { supabaseServer } from '@/lib/supabase/server';
import { getViewer } from '@/lib/auth';
import { cardsByIds, searchNotes } from '@/lib/notes';
import { isUuid, fmtBytes, fmtDate, plural } from '@/lib/format';
import { DOC_TYPES, FILE_TYPES, LANGUAGES, TERMS } from '@/lib/constants';
import { env } from '@/lib/env';
import { PdfViewer } from '@/components/pdf-viewer';
import { BookmarkButton, FollowButton } from '@/components/bookmark';
import { CollectionPicker, ReportButton, ShareButton } from '@/components/note-actions';
import { ActionForm, ConfirmButton, Submit } from '@/components/forms';
import { saveReview, postComment, deleteFeedback } from '@/actions/social';
import { Avatar, Stars } from '@/components/ui';
import { NoteList } from '@/components/note-card';

type Note = {
  id: string; owner_id: string; title: string; description: string; topic: string; doc_type: keyof typeof DOC_TYPES; language: keyof typeof LANGUAGES;
  visibility: string; status: string; allow_download: boolean; academic_year: number; term: string; download_count: number; rating_avg: number; rating_count: number;
  created_at: string; subject_id: string; course_id: string; tags: string[];
  owner: { id: string; full_name: string; avatar_path: string | null; bio: string };
  institution: { name: string; slug: string }; department: { name: string }; subject: { name: string; slug: string }; course: { code: string; name: string };
  file: { file_name: string; mime_type: string; size_bytes: number; page_count: number | null; has_thumb: boolean };
};
type Feedback = {
  reviews: { id: string; rating: number; body: string; created_at: string; user_id: string; full_name: string }[];
  comments: { id: string; parent_id: string | null; body: string; created_at: string; user_id: string; full_name: string }[];
};

const getNote = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  const db = await supabaseServer();
  return (await db.rpc('get_note', { p_id: id })).data as Note | null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const n = await getNote((await params).id);
  if (!n) return { title: 'Note not found', robots: { index: false } };
  const indexable = n.visibility === 'public' && n.status === 'published';
  const description = n.description.slice(0, 160);
  return {
    title: n.title, description, alternates: { canonical: `/notes/${n.id}` },
    robots: indexable ? undefined : { index: false, follow: false },
    openGraph: { title: n.title, description, type: 'article', url: `/notes/${n.id}` },
  };
}

export default async function NotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ published?: string }> }) {
  const n = await getNote((await params).id);
  if (!n) notFound();
  const { published } = await searchParams;
  const viewer = await getViewer();
  const db = await supabaseServer();
  const isOwner = viewer?.id === n.owner_id;
  const canDownload = n.allow_download || isOwner || Boolean(viewer?.isAdmin);

  const [{ data: fb }, saved, cols, follow] = await Promise.all([
    db.rpc('note_feedback', { p_id: n.id }),
    viewer ? db.from('bookmarks').select('note_id').eq('note_id', n.id).maybeSingle() : null,
    viewer ? db.from('collections').select('id, name, collection_notes(note_id)').eq('owner_id', viewer.id).order('name') : null,
    viewer && !isOwner ? db.from('follows').select('followee_id').eq('followee_id', n.owner_id).eq('follower_id', viewer.id).maybeSingle() : null,
  ]);
  if (viewer) await db.from('note_views').upsert({ user_id: viewer.id, note_id: n.id, viewed_at: new Date().toISOString() });
  const feedback = (fb ?? { reviews: [], comments: [] }) as Feedback;
  const mine = feedback.reviews.find((r) => r.user_id === viewer?.id);

  let related = (await searchNotes({ course: n.course_id, limit: 5, sort: 'popular' })).notes.filter((x) => x.id !== n.id);
  if (related.length < 4) {
    const more = (await searchNotes({ subject: n.subject_id, limit: 8, sort: 'popular' })).notes;
    related = [...related, ...await cardsByIds(more.map((m) => m.id).filter((id) => id !== n.id && !related.some((r) => r.id === id)))];
  }
  related = related.slice(0, 4);

  const src = `/api/files/${n.id}`;
  const type = FILE_TYPES[n.file.mime_type]?.label ?? 'File';
  const details: [string, React.ReactNode][] = [
    ['Subject', <Link key="s" href={`/subjects/${n.subject.slug}`}>{n.subject.name}</Link>],
    ['Course', [n.course.code, n.course.name !== n.course.code ? n.course.name : ''].filter(Boolean).join(' ')],
    ['Topic', n.topic],
    ['Institution', <Link key="i" href={`/institutions/${n.institution.slug}`}>{n.institution.name}</Link>],
    ['Department', n.department.name],
    ['Term', `${TERMS[n.term]}, ${n.academic_year}`],
    ['Language', LANGUAGES[n.language]],
    ['Type', DOC_TYPES[n.doc_type]],
    ['File', `${type}, ${fmtBytes(n.file.size_bytes)}${n.file.page_count ? `, ${plural(n.file.page_count, 'page')}` : ''}`],
    ['Shared', fmtDate(n.created_at)],
    ['Downloads', n.download_count.toLocaleString('en')],
  ];
  const top = feedback.comments.filter((c) => !c.parent_id);
  const ld = n.visibility === 'public' && n.status === 'published' ? {
    '@context': 'https://schema.org', '@type': 'LearningResource', name: n.title, description: n.description, url: `${env.siteUrl}/notes/${n.id}`,
    inLanguage: n.language === 'bn' ? 'bn' : 'en', datePublished: n.created_at, learningResourceType: DOC_TYPES[n.doc_type], about: n.subject.name,
    author: { '@type': 'Person', name: n.owner.full_name },
    ...(n.rating_count ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: n.rating_avg, reviewCount: n.rating_count } } : {}),
  } : null;

  const comment = (c: Feedback['comments'][number]) => (
    <div className="grid gap-1">
      <p className="small"><Link href={`/u/${c.user_id}`} className="font-bold">{c.full_name}</Link> <span className="muted">{fmtDate(c.created_at)}</span></p>
      <p className="whitespace-pre-line break-words">{c.body}</p>
      <div className="flex gap-1">
        {(viewer?.id === c.user_id || viewer?.isAdmin) && <ConfirmButton action={deleteFeedback} values={{ id: c.id, kind: 'comment' }} label="Delete comment" question="This comment and any replies will be removed." className="btn btn-sm btn-quiet btn-danger" />}
        {viewer && viewer.id !== c.user_id && <ReportButton target={c.id} kind="comment" />}
      </div>
    </div>
  );

  return (
    <div className="wrap pb-10">
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
      <div className="page-head">
        {published && <p role="status" className="alert alert-ok mb-4">Published. {n.visibility === 'private' ? 'Only you can see it.' : 'Share the link with your classmates.'}</p>}
        {n.status !== 'published' && <p role="status" className="alert alert-error mb-4">{n.status === 'flagged' ? 'This note is under review and hidden from others.' : 'A moderator has taken this note down. It is hidden from others.'}</p>}
        <h1>{n.title}</h1>
        <p className="muted mt-2 flex flex-wrap gap-x-4 gap-y-1"><span>{n.course.code || n.course.name}</span><span>{n.institution.name}</span><Stars value={n.rating_avg} count={n.rating_count} />{n.visibility !== 'public' && <span className="badge">{n.visibility}</span>}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {canDownload ? <a className="btn btn-primary" href={`${src}?download=1`} rel="nofollow"><Download size={16} />Download</a> : <span className="btn" aria-disabled="true">Download turned off</span>}
          <BookmarkButton noteId={n.id} saved={Boolean(saved?.data)} signedIn={Boolean(viewer)} title={n.title} label />
          {viewer && <CollectionPicker noteId={n.id} collections={(cols?.data ?? []).map((c) => ({ id: c.id, name: c.name, has: c.collection_notes.some((x: { note_id: string }) => x.note_id === n.id) }))} />}
          {n.visibility !== 'private' && <ShareButton path={`/notes/${n.id}`} />}
          {isOwner && <Link href={`/notes/${n.id}/edit`} className="btn btn-sm"><Pencil size={15} />Edit</Link>}
          {viewer && !isOwner && <ReportButton target={n.id} kind="note" />}
        </div>
      </div>

      <div className="margined">
        <aside className="in-margin order-2 grid content-start gap-6 lg:order-1" aria-label="About this note">
          <div className="flex items-start gap-3">
            <Avatar id={n.owner.id} name={n.owner.full_name} has={Boolean(n.owner.avatar_path)} size={44} />
            <div className="grid justify-items-start gap-1.5">
              <Link href={`/u/${n.owner.id}`} className="font-bold">{n.owner.full_name}</Link>
              {!isOwner && <FollowButton userId={n.owner_id} following={Boolean(follow?.data)} signedIn={Boolean(viewer)} />}
            </div>
          </div>
          <dl className="grid gap-3">
            {details.map(([k, v]) => <div key={k}><dt className="hint">{k}</dt><dd className="break-words text-[0.93rem]">{v}</dd></div>)}
          </dl>
          {n.tags.length > 0 && <ul className="flex flex-wrap gap-1.5" aria-label="Tags">{n.tags.map((t) => <li key={t}><Link className="chip" href={`/explore?q=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>}
        </aside>

        <div className="page-body order-1 grid min-w-0 content-start gap-8 lg:order-2">
          {n.file.mime_type === 'application/pdf' ? <PdfViewer src={src} title={n.title} />
            : n.file.mime_type.startsWith('image/') ? <div className="rounded border border-line bg-mat p-3"><img src={src} alt={`${n.title}: uploaded page`} className="mx-auto max-h-[80dvh] max-w-full" /></div>
            : <div className="empty"><h2 className="!text-xl">No preview for {type} files</h2><p>{canDownload ? 'Download the file to read it.' : 'The contributor has turned downloads off, so this file can’t be opened here.'}</p></div>}
          <section><h2 className="!text-2xl">About these notes</h2><p className="prose-width mt-2 whitespace-pre-line break-words">{n.description}</p></section>

          <section id="reviews" aria-labelledby="reviews-h" className="rule-top pt-6">
            <h2 id="reviews-h" className="!text-2xl">Reviews</h2>
            {!viewer ? <p className="muted mt-2"><Link href={`/sign-in?next=/notes/${n.id}`}>Sign in</Link> to rate this note.</p>
              : isOwner ? <p className="muted mt-2">Readers can rate your note here. You can’t review your own.</p>
              : (
                <ActionForm action={saveReview} className="panel mt-3 grid gap-3">
                  <input type="hidden" name="note_id" value={n.id} />
                  <fieldset><legend className="label mb-1">{mine ? 'Your rating' : 'Rate this note'}</legend>
                    <div className="flex flex-wrap gap-2">{[1, 2, 3, 4, 5].map((v) => (
                      <label key={v} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded border border-line px-3"><input type="radio" name="rating" value={v} required defaultChecked={mine?.rating === v} />{v} ★</label>))}</div></fieldset>
                  <label className="field"><span className="label">What was useful? <span className="hint">(optional)</span></span><textarea className="input" name="body" maxLength={1500} defaultValue={mine?.body} /></label>
                  <div><Submit>{mine ? 'Update review' : 'Post review'}</Submit></div>
                </ActionForm>
              )}
            <ul className="rows mt-4">
              {feedback.reviews.map((r) => (
                <li key={r.id} className="row !items-start"><div className="grid gap-1">
                  <p className="small"><Link href={`/u/${r.user_id}`} className="font-bold">{r.full_name}</Link> <span aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> <span className="muted">{fmtDate(r.created_at)}</span></p>
                  {r.body && <p className="whitespace-pre-line break-words">{r.body}</p>}
                </div>{(viewer?.id === r.user_id || viewer?.isAdmin) && <ConfirmButton action={deleteFeedback} values={{ id: r.id, kind: 'review' }} label="Delete review" question="Remove this review?" className="btn btn-sm btn-quiet btn-danger" />}</li>
              ))}
              {!feedback.reviews.length && <li className="row muted">No reviews yet.</li>}
            </ul>
          </section>

          <section id="discussion" aria-labelledby="disc-h" className="rule-top pt-6">
            <h2 id="disc-h" className="!text-2xl">Discussion</h2>
            <p className="muted small">Ask about a step, point out a correction or add a source.</p>
            {viewer ? (
              <ActionForm action={postComment} className="mt-3 grid gap-2"><input type="hidden" name="note_id" value={n.id} />
                <textarea className="input" name="body" required minLength={2} maxLength={1500} aria-label="Your question or comment" /><div><Submit>Post comment</Submit></div></ActionForm>
            ) : <p className="muted mt-2"><Link href={`/sign-in?next=/notes/${n.id}`}>Sign in</Link> to join the discussion.</p>}
            <ul className="rows mt-4">
              {top.map((c) => (
                <li key={c.id} className="grid gap-3 border-b border-line py-4">
                  {comment(c)}
                  <div className="grid gap-3 border-l-2 border-line pl-4 empty:hidden">
                    {feedback.comments.filter((r) => r.parent_id === c.id).map((r) => <div key={r.id}>{comment(r)}</div>)}
                  </div>
                  {viewer && <details><summary className="small cursor-pointer font-semibold">Reply</summary>
                    <ActionForm action={postComment} className="mt-2 grid gap-2"><input type="hidden" name="note_id" value={n.id} /><input type="hidden" name="parent_id" value={c.id} />
                      <textarea className="input" name="body" required minLength={2} maxLength={1500} aria-label={`Reply to ${c.full_name}`} /><div><Submit className="btn btn-sm">Post reply</Submit></div></ActionForm></details>}
                </li>
              ))}
              {!top.length && <li className="row muted">No comments yet.</li>}
            </ul>
          </section>
        </div>
      </div>

      {related.length > 0 && <section className="rule-top mt-12 pt-8"><h2 className="mb-5">Related notes</h2><NoteList notes={related} /></section>}
    </div>
  );
}
