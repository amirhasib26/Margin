import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { makePdf } from './fixtures.mjs';

const MAIL = process.env.MAIL_DIR ?? '/home/claude/stack/mail';
const stamp = Date.now();
const alice = { name: 'Alice Rahman', email: `alice${stamp}@example.com`, password: 'correct-horse-9' };
const bob = { name: 'Bob Hasan', email: `bob${stamp}@example.com`, password: 'battery-staple-7' };
const title = `Binary search trees ${stamp}`;
let noteUrl, a, b, anon;
const errors = [];

function mailLink(email, type) {
  const file = fs.readdirSync(MAIL).sort().reverse().map((f) => fs.readFileSync(`${MAIL}/${f}`, 'utf8'))
    .map((m) => m.replace(/=\n/g, '').replace(/=3D/g, '=').replace(/&amp;/g, '&'))
    .find((m) => m.includes(email) && m.includes(`type=${type}`));
  return file?.match(/http:\/\/localhost:3000\/auth\/confirm[^"<\s]+/)?.[0];
}
const sql = (q) => execSync(`psql -h 127.0.0.1 -U postgres -tAc "${q}"`).toString().trim();
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(`${page.url()} ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(`${page.url()} ${m.text()}`));
  return page;
};
async function register(page, u) {
  await page.goto('/sign-up');
  await page.getByLabel('Full name').fill(u.name);
  await page.getByLabel('Email').fill(u.email);
  await page.getByLabel('Password').fill(u.password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('status')).toContainText('confirmation link');
  await expect.poll(() => mailLink(u.email, 'signup')).toBeTruthy();
  await page.goto(mailLink(u.email, 'signup'));
  await page.getByRole('button', { name: 'Confirm my email' }).click();
  await expect(page).toHaveURL(/dashboard\?notice=welcome/);
}
async function fillMeta(page) {
  await page.getByLabel('Note title').fill(title);
  await page.getByLabel('Description').fill('Insertion, deletion and traversal of binary search trees with worked examples.');
  await page.locator('select[name^=institution]').selectOption({ label: 'University of Dhaka' });
  await page.locator('select[name^=department]').selectOption({ label: 'Computer Science and Engineering' });
  await page.locator('select[name^=subject]').selectOption({ label: 'Computer Science' });
  await page.getByLabel('Topic').fill('Data structures');
  await page.getByLabel('Course code').fill('CSE-2101');
  await page.getByLabel('Course name').fill('Data Structures');
  await page.locator('select[name^=term]').selectOption('semester_3');
  await page.locator('select[name^=language]').selectOption('en');
  await page.locator('select[name^=doc_type]').selectOption('lecture_notes');
  await page.getByLabel('Tags').fill('trees, midterm');
}

test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ browser }) => {
  fs.mkdirSync('test-results/fx', { recursive: true });
  await makePdf('test-results/fx/bst.pdf', title);
  fs.writeFileSync('test-results/fx/fake.pdf', 'this is not a pdf at all');
  [a, b, anon] = await Promise.all([1, 2, 3].map(async () => watch(await (await browser.newContext({ acceptDownloads: true, permissions: [] })).newPage())));
});

test('private pages require sign in', async () => {
  for (const p of ['/upload', '/dashboard', '/admin']) {
    await anon.goto(p);
    await expect(anon).toHaveURL(/\/sign-in\?next=/);
  }
});

test('register, verify email, sign out and in', async () => {
  await register(a, alice);
  await register(b, bob);
  await a.getByLabel('Your account').click();
  await a.getByRole('button', { name: 'Sign out' }).click();
  await expect(a.getByRole('link', { name: 'Sign In' })).toBeVisible();
  await a.goto('/sign-in');
  await a.getByLabel('Email').fill(alice.email);
  await a.getByLabel('Password').fill('wrong-password');
  await a.getByRole('button', { name: 'Sign in' }).click();
  await expect(a.getByRole('alert').filter({ hasText: 'don’t match' })).toBeVisible();
  await expect(a.getByLabel('Email')).toHaveValue(alice.email);
  await a.getByLabel('Password').fill(alice.password);
  await a.getByRole('button', { name: 'Sign in' }).click();
  await expect(a).toHaveURL(/dashboard/);
});

test('profile can be edited', async () => {
  await a.goto('/dashboard/settings');
  await a.locator('select[name^=institution]').selectOption({ label: 'University of Dhaka' });
  await a.getByLabel('Short biography').fill('CSE student who likes tidy diagrams.');
  await a.getByLabel('Academic interests').fill('Algorithms, Databases');
  await a.getByRole('button', { name: 'Save profile' }).click();
  await expect(a.getByRole('status')).toContainText('Profile saved');
  await a.reload();
  await expect(a.getByLabel('Short biography')).toHaveValue('CSE student who likes tidy diagrams.');
});

test('upload rejects a fake PDF, then publishes a real one', async () => {
  await a.goto('/upload');
  await a.locator('input[name=file]').setInputFiles('test-results/fx/fake.pdf');
  await fillMeta(a);
  await a.getByRole('checkbox', { name: /I own this material/ }).check();
  await a.getByRole('button', { name: 'Publish note' }).click();
  await expect(a.getByRole('alert').filter({ hasText: 'isn’t a valid' })).toBeVisible();
  await expect(a.getByLabel('Note title')).toHaveValue(title);
  await a.locator('input[name=file]').setInputFiles('test-results/fx/bst.pdf');
  await a.getByRole('button', { name: 'Publish note' }).click();
  await expect(a).toHaveURL(/\/notes\/[0-9a-f-]{36}\?published=1/);
  noteUrl = new URL(a.url()).pathname;
  await expect(a.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(a.getByText('1 of 3')).toBeVisible();
  await expect(a.locator('canvas').first()).toBeVisible();
  await a.getByRole('button', { name: 'Next page' }).click();
  await expect(a.getByText('2 of 3')).toBeVisible();
  await expect(a.getByText('PDF, ')).toContainText('3 pages');
});

test('search, suggestions, filters, views', async () => {
  await anon.goto('/explore?q=travers');
  await expect(anon.getByRole('link', { name: title })).toBeVisible();
  await anon.goto('/explore?q=cse2101');
  await expect(anon.getByRole('link', { name: title })).toBeVisible();
  await expect(anon.locator('.note-thumb img').first()).toHaveJSProperty('complete', true);
  expect(await anon.locator('.note-thumb img').first().evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  await anon.getByRole('combobox', { name: 'Search notes' }).fill('Binary sea');
  await expect(anon.getByRole('option', { name: new RegExp(title) })).toBeVisible();
  await anon.getByRole('combobox', { name: 'Search notes' }).press('ArrowDown');
  await anon.getByRole('combobox', { name: 'Search notes' }).press('Enter');
  await expect(anon).toHaveURL(new RegExp(noteUrl));
  await anon.goto('/explore');
  await anon.locator('select[name^=subject]').selectOption({ label: 'Physics' });
  await expect(anon.getByText('No notes match yet')).toBeVisible();
  await anon.getByRole('link', { name: 'Clear filters' }).click();
  await expect(anon).toHaveURL(/\/explore$/);
  await expect(anon.locator('select[name=subject]')).toHaveValue('');
  await anon.locator('select[name^=term]').selectOption('semester_3');
  await expect(anon).toHaveURL(/term=semester_3/);
  await expect(anon.getByRole('link', { name: title })).toBeVisible();
  await anon.getByRole('link', { name: 'List view' }).click();
  await expect(anon.locator('ul.note-list')).toBeVisible();
  for (const s of ['downloads', 'rating', 'popular', 'newest']) {
    await anon.goto(`/explore?sort=${s}`);
    await expect(anon.getByRole('link', { name: title })).toBeVisible();
  }
  await anon.goto('/explore?q=%27%3B%20drop%20table%20--&page=abc&subject=zzz');
  await expect(anon.getByRole('heading', { name: 'Explore notes' })).toBeVisible();
});

test('download is counted and respects the owner setting', async () => {
  await anon.goto(noteUrl);
  const [dl] = await Promise.all([anon.waitForEvent('download'), anon.getByRole('link', { name: 'Download', exact: true }).click()]);
  expect(dl.suggestedFilename()).toBe('bst.pdf');
  expect(fs.statSync(await dl.path()).size).toBeGreaterThan(500);
  await anon.reload();
  await expect(anon.locator('dl')).toContainText('1');
  expect(sql(`select download_count from notes where title='${title}'`)).toBe('1');
  await a.goto(`${noteUrl}/edit`);
  await a.getByRole('checkbox', { name: /Let readers download/ }).uncheck();
  await a.getByRole('button', { name: 'Save changes' }).click();
  await expect(a.getByRole('status')).toContainText('Changes saved');
  await expect(a.getByRole('checkbox', { name: /Let readers download/ })).not.toBeChecked();
  const id = noteUrl.split('/')[2];
  expect((await anon.request.get(`/api/files/${id}?download=1`)).status()).toBe(403);
  await anon.goto(noteUrl);
  await expect(anon.getByText('Download turned off')).toBeVisible();
  await expect(anon.locator('canvas').first()).toBeVisible();
});

test('bookmark, collection, review, discussion, follow, report, notifications', async () => {
  await b.goto(noteUrl);
  await b.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(b.getByRole('button', { name: 'Saved' })).toBeVisible();
  await b.getByRole('button', { name: 'Follow' }).click();
  await expect(b.getByRole('button', { name: 'Following' })).toBeVisible();
  await b.getByRole('radio', { name: '5 ★' }).check();
  await b.getByLabel(/What was useful/).fill('The deletion walkthrough is very clear.');
  await b.getByRole('button', { name: 'Post review' }).click();
  await expect(b.getByRole('status').filter({ hasText: 'review is saved' })).toBeVisible();
  await expect(b.getByLabel(/Rated 5.0/).first()).toBeVisible();
  await b.getByLabel('Your question or comment').fill('Could you add AVL rotations?');
  await b.getByRole('button', { name: 'Post comment' }).click();
  await expect(b.locator('#discussion li').first()).toContainText('AVL rotations');
  await b.getByRole('button', { name: 'Add to collection' }).click();
  await b.getByText('New collection').click();
  const dialog = b.getByRole('dialog');
  await dialog.locator('input[name=name], input[aria-label=Name]').fill('Final exam resources');
  await dialog.locator('select[name=visibility]').selectOption('public');
  await dialog.getByRole('button', { name: 'Create collection' }).click();
  await dialog.getByRole('checkbox', { name: 'Final exam resources' }).check();
  await dialog.getByRole('button', { name: 'Close' }).click();

  await b.goto('/dashboard/saved');
  await expect(b.getByRole('link', { name: title })).toBeVisible();
  await b.goto('/dashboard/recent');
  await expect(b.getByRole('link', { name: title })).toBeVisible();
  await b.goto('/dashboard/collections');
  await b.getByRole('link', { name: /Final exam resources/ }).click();
  await expect(b.getByRole('link', { name: title })).toBeVisible();
  const collectionUrl = new URL(b.url()).pathname;
  await anon.goto(collectionUrl);
  await expect(anon.getByRole('link', { name: title })).toBeVisible();
  await b.getByRole('button', { name: 'Edit' }).click();
  await b.getByRole('dialog').locator('input[name=name], input[aria-label=Name]').fill('Exam week');
  await b.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
  await expect(b.getByRole('dialog').getByRole('status')).toContainText('updated');
  await b.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(b.getByRole('heading', { level: 1 })).toHaveText('Exam week');
  await b.getByRole('button', { name: `Remove ${title}` }).click();
  await expect(b.getByText('This collection is empty')).toBeVisible();
  await b.getByRole('button', { name: 'Delete collection' }).click();
  await b.getByRole('button', { name: 'Yes, delete collection' }).click();
  await expect(b).toHaveURL(/dashboard\/collections$/);

  await a.goto('/dashboard/notifications');
  await expect(a.getByRole('link', { name: /Bob Hasan followed you/ })).toBeVisible();
  await expect(a.getByRole('link', { name: /reviewed/ })).toBeVisible();
  await expect(a.getByRole('link', { name: /commented/ })).toBeVisible();
  await a.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(a.getByRole('button', { name: 'Mark all as read' })).toHaveCount(0);
  await a.goto(noteUrl);
  await a.getByText('Reply', { exact: true }).click();
  await a.getByLabel('Reply to Bob Hasan').fill('Yes, next week.');
  await a.getByRole('button', { name: 'Post reply' }).click();
  await expect(a.getByText('Yes, next week.').first()).toBeVisible();

  await b.goto(noteUrl);
  await b.getByRole('button', { name: 'Report', exact: true }).first().click();
  await b.getByRole('dialog').locator('select[name=reason]').selectOption('copyright');
  await b.getByRole('dialog').getByRole('button', { name: 'Send report' }).click();
  await expect(b.getByRole('dialog').getByRole('status')).toContainText('Report sent');

  await anon.goto('/community');
  await expect(anon.getByRole('heading', { name: 'Alice Rahman' })).toBeVisible();
  await anon.goto('/');
  await expect(anon.getByRole('heading', { name: 'Trending notes' })).toBeVisible();
  await expect(anon.getByRole('link', { name: title })).toBeVisible();
});

test('visibility: unlisted by link only, private for owner only', async () => {
  const id = noteUrl.split('/')[2];
  for (const [vis, anonSees] of [['unlisted', true], ['private', false]]) {
    await a.goto(`${noteUrl}/edit`);
    await a.locator('select[name^=visibility]').selectOption(vis);
    await a.getByRole('button', { name: 'Save changes' }).click();
    await expect(a.getByRole('status')).toContainText('Changes saved');
    const res = await anon.goto(noteUrl);
    expect(res.status()).toBe(anonSees ? 200 : 404);
    expect((await anon.request.get(`/api/thumb/${id}`)).status()).toBe(anonSees ? 200 : 404);
    expect((await anon.request.get(`/api/files/${id}`, { maxRedirects: 0 })).status()).toBe(anonSees ? 302 : 404);
    if (anonSees) await expect(anon.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await anon.goto('/explore');
    await expect(anon.getByRole('link', { name: title })).toHaveCount(0);
    expect(await (await anon.request.get('/sitemap.xml')).text()).not.toContain(id);
  }
  await a.goto(`${noteUrl}/edit`);
  await a.locator('select[name^=visibility]').selectOption('public');
  await a.getByRole('button', { name: 'Save changes' }).click();
  await expect(a.getByRole('status')).toContainText('Changes saved');
  expect(await (await anon.request.get('/sitemap.xml')).text()).toContain(id);
});

test('admin: access control, moderation, users, catalogue, messages', async () => {
  expect((await b.goto('/admin')).status()).toBe(404);
  await anon.goto('/copyright');
  await anon.locator('input[name=name], input[aria-label=Name]').fill('Rights Holder');
  await anon.getByLabel('Email').fill('holder@example.com');
  await anon.getByLabel('Message').fill('This is a test notice about a work I own.');
  await anon.getByRole('button', { name: 'Send message' }).click();
  await expect(anon.getByRole('status')).toContainText('received');

  sql(`update user_roles set role='admin' where user_id=(select id from auth.users where email='${alice.email}')`);
  await a.goto('/admin');
  await expect(a.getByRole('heading', { name: 'Statistics' })).toBeVisible();
  await a.goto('/admin/messages');
  await expect(a.getByText('This is a test notice').first()).toBeVisible();
  await a.goto('/admin/reports');
  await a.getByRole('button', { name: 'Remove content' }).first().click();
  await a.getByRole('button', { name: 'Yes, remove content' }).click();
  await expect.poll(() => sql(`select status from notes where title='${title}'`)).toBe('removed');
  expect((await anon.goto(noteUrl)).status()).toBe(404);
  await a.goto('/admin/notes?status=removed');
  await a.locator('li', { hasText: title }).getByRole('button', { name: 'Approve' }).click();
  await expect.poll(() => sql(`select status from notes where title='${title}'`)).toBe('published');

  await a.goto('/admin/users?q=Bob');
  await a.locator('li', { hasText: bob.name }).first().getByRole('button', { name: 'Suspend' }).click();
  await a.getByRole('button', { name: 'Yes, suspend' }).click();
  await expect(a.locator('li', { hasText: bob.name }).first()).toContainText('suspended');
  await b.goto('/upload');
  await expect(b.getByText('Your account is suspended')).toBeVisible();

  await a.goto('/admin/catalog');
  const inst = `Test College ${stamp}`;
  const add = a.locator('section', { hasText: 'Institutions' }).locator('form').first();
  await add.locator('input[name=name], input[aria-label=Name]').fill(inst);
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add.getByRole('status')).toContainText('Saved');
  await anon.goto('/institutions?q=test+college');
  await expect(anon.getByRole('link', { name: inst })).toBeVisible();
  await a.goto('/admin/activity');
  await expect(a.getByText(/set user/).first()).toBeVisible();
});

test('password recovery', async () => {
  await anon.goto('/forgot-password');
  await anon.getByLabel('Email').fill(bob.email);
  await anon.getByRole('button', { name: 'Send reset link' }).click();
  await expect(anon.getByRole('status')).toContainText('reset link');
  await expect.poll(() => mailLink(bob.email, 'recovery')).toBeTruthy();
  await anon.goto(mailLink(bob.email, 'recovery'));
  await anon.getByRole('button', { name: 'Continue' }).click();
  await anon.getByLabel('New password').fill('a-brand-new-password');
  await anon.getByLabel('Repeat it').fill('a-brand-new-password');
  await anon.getByRole('button', { name: 'Save password' }).click();
  await expect(anon).toHaveURL(/notice=password/);
  await anon.context().clearCookies();
});

test('owner can delete a note and its file', async () => {
  const id = noteUrl.split('/')[2];
  const path = sql(`select storage_path from note_files where note_id='${id}'`);
  await a.goto('/dashboard/notes');
  await a.locator('li', { hasText: title }).getByRole('button', { name: 'Delete' }).click();
  await a.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(a.getByRole('status')).toContainText('Note deleted');
  expect(sql(`select count(*) from storage.objects where name='${path}'`)).toBe('0');
});

test('no browser errors during the run', async () => { expect(errors).toEqual([]); });
