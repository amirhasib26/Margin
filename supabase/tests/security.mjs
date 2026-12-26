// Attacks the data API the way a hostile client would: with the public key and a normal account.
// Run against a LOCAL or staging project only (it creates throwaway users).
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';

const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, opts);
const anon = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, opts);
let failed = 0, passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ' ' + detail}`); };
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

async function user(tag) {
  const email = `${tag}${Date.now()}@sec.test`, password = 'security-test-pass-1';
  const { user } = must(await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: tag, role: 'admin' } }));
  const db = createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, opts);
  must(await db.auth.signInWithPassword({ email, password }));
  return { id: user.id, db };
}

const owner = await user('owner'), attacker = await user('attacker');
const first = async (t) => must(await admin.from(t).select('id').limit(1))[0].id;
const [inst, dept, subj] = [await first('institutions'), await first('departments'), await first('subjects')];
const course = must(await admin.from('courses').insert({ institution_id: inst, subject_id: subj, code: `SEC${Date.now() % 1e6}`, name: 'Security' }).select('id').single()).id;
const base = { owner_id: owner.id, description: 'A description that is long enough to pass.', institution_id: inst, department_id: dept, subject_id: subj, course_id: course,
  academic_year: 2026, term: 'spring', topic: 'security', language: 'en', doc_type: 'other', rights_confirmed: true };
const notes = {};
for (const visibility of ['public', 'unlisted', 'private']) {
  const id = must(await admin.from('notes').insert({ ...base, title: `Secret ${visibility} note`, visibility }).select('id').single()).id;
  const path = `files/${owner.id}/${id}.pdf`;
  must(await admin.storage.from('notes').upload(path, new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), { contentType: 'application/pdf' }));
  must(await admin.from('note_files').insert({ note_id: id, storage_path: path, file_name: 'x.pdf', mime_type: 'application/pdf', size_bytes: 13, sha256: id }));
  notes[visibility] = { id, path };
}
const ids = Object.values(notes).map((n) => n.id);

for (const [who, db] of [['anon', anon], ['other user', attacker.db]]) {
  const listed = (await db.from('notes').select('id').in('id', ids)).data ?? [];
  check(`${who}: table reads show only the public note`, listed.length === 1 && listed[0].id === notes.public.id, JSON.stringify(listed));
  check(`${who}: unlisted readable by exact id`, Boolean((await db.rpc('get_note', { p_id: notes.unlisted.id })).data));
  check(`${who}: private not readable by id`, !(await db.rpc('get_note', { p_id: notes.private.id })).data);
  const found = (await db.rpc('search_notes', { p_q: 'secret' })).data ?? [];
  check(`${who}: search returns no unlisted or private`, found.every((r) => r.id !== notes.unlisted.id && r.id !== notes.private.id));
  check(`${who}: storage paths are hidden`, Boolean((await db.from('note_files').select('storage_path')).error));
  check(`${who}: cannot download a stored object`, Boolean((await db.storage.from('notes').download(notes.public.path)).error));
  check(`${who}: cannot sign a URL`, Boolean((await db.storage.from('notes').createSignedUrl(notes.public.path, 60)).error));
  check(`${who}: cannot list the bucket`, ((await db.storage.from('notes').list(`files/${owner.id}`)).data ?? []).length === 0);
}

const a = attacker.db;
const role = async () => must(await admin.from('user_roles').select('role, suspended').eq('user_id', attacker.id).single());
check('signup metadata cannot set a role', (await role()).role === 'student');
await a.from('user_roles').update({ role: 'admin' }).eq('user_id', attacker.id);
await a.from('user_roles').upsert({ user_id: attacker.id, role: 'admin' });
check('cannot promote yourself', (await role()).role === 'student');
check('admin_set_user refused', Boolean((await a.rpc('admin_set_user', { p_user: attacker.id, p_role: 'admin', p_suspended: false })).error));
check('admin_set_note_status refused', Boolean((await a.rpc('admin_set_note_status', { p_note: notes.public.id, p_status: 'removed' })).error));
check('admin_stats refused', Boolean((await a.rpc('admin_stats')).error));
check('anon cannot call admin functions', Boolean((await anon.rpc('admin_stats')).error));
check('server-only record_download refused', Boolean((await a.rpc('record_download', { p_note: notes.public.id, p_user: null, p_visitor: 'x' })).error));
check('rate limiter not callable', Boolean((await a.rpc('consume_rate_limit', { p_bucket: 'x', p_limit: 1, p_window_seconds: 1 })).error));
check('cannot forge a notification', Boolean((await a.rpc('notify', { p_user: owner.id, p_kind: 'x', p_message: 'x', p_link: '/x' })).error)
  && Boolean((await a.from('notifications').insert({ user_id: owner.id, kind: 'x', message: 'x', link: '/x' })).error));
check('cannot insert a note directly', Boolean((await a.from('notes').insert({ ...base, owner_id: attacker.id, title: 'Injected note' })).error));
check('cannot attach a file record', Boolean((await a.from('note_files').insert({ note_id: notes.public.id, storage_path: notes.private.path, file_name: 'x', mime_type: 'application/pdf', size_bytes: 1, sha256: 'x' })).error));
await a.from('notes').update({ title: 'Defaced title' }).eq('id', notes.public.id);
await a.from('notes').delete().eq('id', notes.public.id);
check("cannot edit or delete another's note", must(await admin.from('notes').select('title').eq('id', notes.public.id).single()).title === 'Secret public note');
check('owner cannot write counters', Boolean((await owner.db.from('notes').update({ download_count: 9999 }).eq('id', notes.public.id)).error));
check('owner cannot write status', Boolean((await owner.db.from('notes').update({ status: 'published' }).eq('id', notes.public.id)).error));
check('cannot review a private note', Boolean((await a.from('reviews').insert({ note_id: notes.private.id, rating: 5 })).error));
check('owner cannot review own note', Boolean((await owner.db.from('reviews').insert({ note_id: notes.public.id, rating: 5 })).error));
check('cannot review as someone else', Boolean((await a.from('reviews').insert({ note_id: notes.public.id, rating: 5, user_id: owner.id })).error));
check('cannot bookmark a private note', Boolean((await a.from('bookmarks').insert({ note_id: notes.private.id })).error));
const col = must(await owner.db.from('collections').insert({ name: 'Mine' }).select('id').single()).id;
check('cannot add to another collection', Boolean((await a.from('collection_notes').insert({ collection_id: col, note_id: notes.public.id })).error));
check("private collection hidden", !(await a.rpc('get_collection', { p_id: col })).data);
must(await owner.db.from('collections').update({ visibility: 'public' }).eq('id', col));
must(await owner.db.from('collection_notes').insert([{ collection_id: col, note_id: notes.unlisted.id }, { collection_id: col, note_id: notes.public.id }]));
const shared = (await a.rpc('get_collection', { p_id: col })).data;
check('shared collection does not leak unlisted notes', shared?.note_ids.length === 1, JSON.stringify(shared?.note_ids));
check("cannot read another's history", ((await a.from('downloads').select('*').eq('user_id', owner.id)).data ?? []).length === 0
  && ((await a.from('bookmarks').select('*').eq('user_id', owner.id)).data ?? []).length === 0);
check('contact messages unreadable', ((await a.from('contact_messages').select('*')).data ?? []).length === 0);
check('anon cannot write anything', Boolean((await anon.from('comments').insert({ note_id: notes.public.id, body: 'spam' })).error));

let limited = false;
for (let i = 0; i < 45 && !limited; i++) limited = Boolean((await a.from('comments').insert({ note_id: notes.public.id, body: `flood ${i}` })).error?.message.includes('RATE_LIMITED'));
check('comment flooding is rate limited in the database', limited);

const r1 = await user('r1'), r2 = await user('r2');
for (const u of [attacker, r1, r2]) must(await u.db.from('reports').insert({ note_id: notes.public.id, reason: 'spam' }));
check('three reporters hide a note', must(await admin.from('notes').select('status').eq('id', notes.public.id).single()).status === 'flagged');
check('flagged note hidden from the public', !(await anon.rpc('get_note', { p_id: notes.public.id })).data);
must(await admin.from('user_roles').update({ suspended: true }).eq('user_id', attacker.id));
check('suspended user cannot post', Boolean((await a.from('follows').insert({ followee_id: owner.id })).error));

// clean up
await admin.storage.from('notes').remove(Object.values(notes).map((n) => n.path));
for (const u of [owner, attacker, r1, r2]) await admin.auth.admin.deleteUser(u.id);
await admin.from('courses').delete().eq('id', course);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
