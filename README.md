# MARGIN: Good notes travel.

A note-sharing platform for university and college students.
Next.js 16 (App Router, TypeScript, Tailwind 4) with Supabase (PostgreSQL, Auth, Storage).

## What is in it

- Public pages: home, explore (full-text search, filters, sorting, grid/list, suggestions), note reader, subjects, institutions, community, contributor profiles, shared collections, about, contact, privacy, terms, copyright.
- Accounts: sign up, email verification, sign in/out, password reset, profile and picture.
- Uploads: PDF, PNG, JPEG, WEBP, DOCX, PPTX up to 25 MB, with progress, server-side content checks, thumbnails, public/unlisted/private, download on/off, edit and delete.
- Dashboard: statistics, uploads, saved, collections, recently viewed, download history, reviews, notifications, settings.
- Community: follow, review, discuss, report.
- Admin (`/admin`): statistics, users, resources, reports, messages, catalogue, activity log.

## Set up (about 30 minutes)

You need Node 20.9 or newer, a free [Supabase](https://supabase.com) project and, to go live, a [Vercel](https://vercel.com) account.

### 1. Database and storage

Either with the Supabase CLI:

    npx supabase init
    npx supabase link --project-ref YOUR_PROJECT_REF
    npx supabase db push

or paste the files in `supabase/migrations/` into the SQL editor, in number order.
Then run `supabase/seed.sql` once. It adds institutions, departments and subjects, and no users or notes. Check the institution list; you can edit it in `/admin/catalog`.

Use a new, empty project: `0003_security.sql` revokes default access on the whole `public` schema.

### 2. Authentication (Supabase dashboard)

1. Authentication > URL Configuration: set **Site URL** to your site's address (locally `http://localhost:3000`).
2. Authentication > Providers > Email: keep **Confirm email** on.
3. Authentication > Email Templates: replace **Confirm signup** with `supabase/templates/confirmation.html` and **Reset password** with `supabase/templates/recovery.html`. **The links will not work without this.**
4. Project Settings > Authentication > SMTP: add your own mail service (Resend, Postmark, SES). Supabase's built-in sender is heavily rate limited and not meant for real users.

### 3. Environment

    cp .env.example .env.local

Fill in the project URL, anon key, **service role key** and site URL. The service role key bypasses all database security: keep it server-side, never commit it.

    npm install
    npm run dev

### 4. First administrator

Register through the site, then run in the SQL editor:

    update public.user_roles set role = 'admin'
     where user_id = (select id from auth.users where email = 'you@example.com');

Later admins can be appointed in `/admin/users`.

### 5. Deploy

Push to a Git repository, import it in Vercel, add the same environment variables (`NEXT_PUBLIC_SITE_URL` = the live address), deploy, then update the Supabase Site URL. Rebuild after changing any `NEXT_PUBLIC_` value.

## How access is protected

- Row level security is on for every table. Roles live in `user_roles`, which no user can write.
- Only public, published notes can be listed. Unlisted notes are readable only by their exact link; private notes only by the owner and admins.
- Both storage buckets are private with no client policies. Files are served by `/api/files/[id]` after a permission check, through a 60-second signed URL.
- Uploads go to a staging folder, then the server checks the actual bytes before publishing.
- Writes such as reviews, comments and reports are rate limited inside the database.
- Three open reports from different accounts hide a note until a moderator decides.

## Checks

    npm run typecheck && npm run lint && npm run build
    npm run test:security     # LOCAL or staging only: creates and removes test users

`tests/flows.spec.mjs` and `tests/ui.spec.mjs` are Playwright tests. They also need `psql` access to the database on 127.0.0.1 and captured email files in `MAIL_DIR`, so they will need adapting to your local setup. Never run them against production.

They were run against real PostgreSQL 16, Supabase Auth 2.170, PostgREST 12.2 and Storage API 1.19 running locally behind a small gateway, **not** a hosted Supabase project. After deploying, repeat one full pass by hand: sign up, confirm, upload, search, download, reset password.

## Backups

- Database: paid Supabase plans include daily backups. On the free plan, schedule `supabase db dump` yourself.
- Files: database backups do **not** include Storage. Copy the `notes` and `avatars` buckets separately (for example with `rclone` over Supabase's S3 endpoint).
- Schema changes: add a new numbered migration; don't edit applied ones.

## Known limits

- No virus scanning of uploads. Add one before opening to the public at scale.
- "Downloads off" hides the download button and blocks the download link, but someone who can view a file can still copy it.
- The PDF reader draws pages as images, so screen readers cannot read the document text. Downloadable files can be read in the user's own reader.
- DOCX and PPTX have no in-browser preview.
- A file cannot be replaced in place: delete and upload again.
- Account deletion is by request through the contact form.
- Contact messages are stored for admins; nothing is emailed automatically.
- Followers are notified when a note is first published as public, not when it is made public later.
- The privacy, terms and copyright pages are drafts. Have them reviewed before launch.
