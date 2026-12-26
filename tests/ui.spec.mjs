// Layout and accessibility sweep. Creates demo notes through the real UI: local or staging only.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { makePdf } from './fixtures.mjs';

const stamp = Date.now();
const u = { email: `demo${stamp}@example.com`, password: 'demo-password-123' };
const sql = (q) => execSync(`psql -h 127.0.0.1 -U postgres -tAc "${q}"`).toString().trim();
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').trim().split('\n').map((l) => l.split(/=(.*)/).slice(0, 2)));
const notes = [
  ['Thermodynamics: entropy and the second law', 'Physics', 'PHY-1103'],
  ['Organic reaction mechanisms, summarised for the final', 'Chemistry', 'CHEM-2201'],
  ['তথ্য কাঠামো: লিংকড লিস্ট ও স্ট্যাক', 'Computer Science', 'CSE-2101'],
];
let page, noteUrl;

async function signIn(p) {
  await p.goto('/sign-in');
  await p.getByLabel('Email').fill(u.email);
  await p.getByLabel('Password').fill(u.password);
  await p.getByRole('button', { name: 'Sign in' }).click();
  await expect(p).toHaveURL(/dashboard/);
}
test.describe.configure({ mode: 'serial' });
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST', headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ ...u, email_confirm: true, user_metadata: { full_name: 'Nusrat Jahan' } }),
  });
  sql(`update user_roles set role='admin' where user_id=(select id from auth.users where email='${u.email}')`);
  page = await (await browser.newContext()).newPage();
  await signIn(page);
  fs.mkdirSync('test-results/fx', { recursive: true });
  for (const [i, [title, subject, code]] of notes.entries()) {
    const file = `test-results/fx/demo${i}.pdf`;
    await makePdf(file, ['Entropy and the second law', 'Reaction mechanisms', 'Linked lists and stacks'][i], i + 2);
    fs.appendFileSync(file, `%${stamp}`);
    await page.goto('/upload');
    await page.locator('input[name=file]').setInputFiles(file);
    await page.locator('input[name=title]').fill(title);
    await page.locator('textarea[name=description]').fill('Demonstration content used only for layout testing on a local machine.');
    for (const [n, label] of [['institution', 'University of Dhaka'], ['department', 'General / Other'], ['subject', subject]]) await page.locator(`select[name=${n}]`).selectOption({ label });
    await page.locator('input[name=topic]').fill('Revision');
    await page.locator('input[name=course_code]').fill(code);
    await page.locator('select[name=term]').selectOption('semester_2');
    await page.locator('select[name=language]').selectOption(i === 2 ? 'bn' : 'en');
    await page.locator('select[name=doc_type]').selectOption('summary');
    await page.locator('input[name=tags]').fill('revision');
    await page.locator('input[name=rights]').check();
    await page.getByRole('button', { name: 'Publish note' }).click();
    await expect(page).toHaveURL(/published=1/);
    noteUrl = new URL(page.url()).pathname;
  }
});

const routes = () => ['/', '/explore', '/explore?view=list', '/subjects', '/subjects/physics', '/institutions', '/community', noteUrl, `${noteUrl}/edit`, '/upload',
  '/dashboard', '/dashboard/notes', '/dashboard/collections', '/dashboard/settings', '/dashboard/reviews', '/dashboard/notifications',
  '/admin', '/admin/users', '/admin/notes', '/admin/reports', '/admin/catalog', '/admin/activity', '/admin/messages', '/about', '/contact', '/privacy', '/terms', '/copyright', '/nope'];

for (const [w, h] of [[360, 740], [768, 1024], [1440, 900]]) {
  test(`no horizontal overflow at ${w}px`, async () => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: w, height: h });
    const bad = [];
    for (const r of routes()) {
      await page.goto(r, { waitUntil: 'networkidle' });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 1) bad.push(`${r} +${over}px`);
    }
    expect(bad).toEqual([]);
  });
}

for (const theme of ['light', 'dark']) {
  test(`axe WCAG A/AA, ${theme} theme`, async () => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/');
    await page.evaluate((t) => localStorage.setItem('theme', t), theme);
    const found = [];
    for (const r of [...routes(), '/sign-in', '/sign-up', '/forgot-password']) {
      await page.goto(r, { waitUntil: 'networkidle' });
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      for (const v of res.violations) found.push(`${r} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`);
    }
    expect(found).toEqual([]);
  });
}

test('keyboard: skip link and mobile menu', async () => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/about');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.getByLabel('Open menu').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.menu-panel').getByRole('link', { name: 'Community' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu-panel').getByRole('link', { name: 'Community' })).toBeHidden();
});

test('screenshots', async ({ browser }) => {
  const anon = await (await browser.newContext()).newPage();
  const shot = async (p, url, name, w, h, theme = 'light', full = false) => {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(url);
    await p.evaluate((t) => { localStorage.setItem('theme', t); document.documentElement.dataset.theme = t; }, theme);
    await p.waitForLoadState('networkidle'); await p.waitForTimeout(700);
    await p.screenshot({ path: `test-results/shots/${name}.png`, fullPage: full });
  };
  await shot(anon, '/', 'home', 1280, 800);
  await shot(anon, '/', 'home-full', 1280, 800, 'light', true);
  await shot(anon, '/explore', 'explore', 1280, 850);
  await shot(anon, noteUrl, 'note-mobile', 390, 844);
  await shot(anon, '/', 'home-mobile', 390, 844);
  await shot(anon, '/explore', 'explore-dark', 1280, 850, 'dark');
});
