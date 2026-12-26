import { DOC_TYPES, LANGUAGES, TERMS, VISIBILITY } from '@/lib/constants';

export type Catalog = { institutions: { id: string; name: string }[]; departments: { id: string; name: string }[]; subjects: { id: string; name: string }[] };

export function NoteFields({ catalog, values }: { catalog: Catalog; values: Record<string, string> }) {
  const select = (name: string, label: string, options: [string, string][], blank = `Choose ${label.toLowerCase()}`) => (
    <label className="field"><span className="label">{label}</span>
      <select className="input" name={name} required defaultValue={values[name] ?? ''}>
        <option value="" disabled>{blank}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></label>
  );
  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, hint?: string) => (
    <label className="field"><span className="label">{label}</span><input className="input" name={name} defaultValue={values[name]} {...props} />{hint && <span className="hint">{hint}</span>}</label>
  );
  const ids = (l: { id: string; name: string }[]) => l.map((x) => [x.id, x.name] as [string, string]);
  return (
    <>
      {input('title', 'Note title', { required: true, minLength: 4, maxLength: 160 })}
      <label className="field"><span className="label">Description</span>
        <textarea className="input" name="description" required minLength={20} maxLength={4000} defaultValue={values.description} placeholder="What does it cover, and who will find it useful?" />
        <span className="hint">At least 20 characters.</span></label>
      <div className="grid gap-4 sm:grid-cols-2">
        {select('institution', 'Institution', ids(catalog.institutions))}
        {select('department', 'Department', ids(catalog.departments))}
        {select('subject', 'Subject', ids(catalog.subjects))}
        {input('topic', 'Topic', { required: true, maxLength: 160 })}
        {input('course_code', 'Course code', { maxLength: 30 }, 'For example CSE-2101. Enter a code, a name, or both.')}
        {input('course_name', 'Course name', { maxLength: 160 })}
        {input('year', 'Academic year', { required: true, type: 'number', min: 1990, max: 2100, inputMode: 'numeric' }, 'The year you took the course.')}
        {select('term', 'Semester or term', Object.entries(TERMS), 'Choose a term')}
        {select('language', 'Language', Object.entries(LANGUAGES))}
        {select('doc_type', 'Document type', Object.entries(DOC_TYPES))}
      </div>
      {input('tags', 'Tags', { required: true, maxLength: 420 }, 'Separate with commas, up to 10. For example: recursion, midterm')}
      {select('visibility', 'Visibility', Object.entries(VISIBILITY))}
      <label className="check"><input type="checkbox" name="allow_download" defaultChecked={values.allow_download !== 'false'} />
        <span>Let readers download the file <span className="hint block">If off, readers can still view PDFs and images on MARGIN. This discourages copying but can’t fully prevent it.</span></span></label>
    </>
  );
}
