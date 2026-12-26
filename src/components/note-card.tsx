import Link from 'next/link';
import type { NoteCardData } from '@/lib/notes';
import { DOC_TYPES, FILE_TYPES } from '@/lib/constants';
import { fmtDate, plural } from '@/lib/format';
import { getViewer } from '@/lib/auth';
import { BookmarkButton } from './bookmark';
import { Stars } from './ui';

export async function NoteList({ notes, view = 'grid' }: { notes: NoteCardData[]; view?: string }) {
  const viewer = await getViewer();
  return (
    <ul className={view === 'list' ? 'note-list' : 'note-grid'}>
      {notes.map((n) => {
        const type = FILE_TYPES[n.mime_type]?.label ?? 'File';
        return (
          <li key={n.id} className="note">
            <div className="note-thumb">
              {n.has_thumb ? <img src={`/api/thumb/${n.id}`} alt="" loading="lazy" /> : <div className="blank" aria-hidden="true">{type}</div>}
            </div>
            <div className="note-body">
              <h3 className="note-title"><Link href={`/notes/${n.id}`}>{n.title}</Link></h3>
              <p className="small">{n.subject_name}, {n.course_code || n.course_name}</p>
              <p className="small muted">{n.institution_name}</p>
              <p className="small muted">{n.owner_name}, {fmtDate(n.created_at)}</p>
              <p className="small muted">
                <span className="badge">{type}</span> {DOC_TYPES[n.doc_type as keyof typeof DOC_TYPES]}
                {n.page_count ? `, ${plural(n.page_count, 'page')}` : ''}
                {n.visibility !== 'public' && <> <span className="badge">{n.visibility}</span></>}
              </p>
            </div>
            <div className="note-foot">
              <span>{plural(n.download_count, 'download')}</span>
              <Stars value={n.rating_avg} count={n.rating_count} />
              <BookmarkButton noteId={n.id} saved={n.saved} signedIn={Boolean(viewer)} title={n.title} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
