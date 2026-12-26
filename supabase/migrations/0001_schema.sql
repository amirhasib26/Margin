-- MARGIN core schema. `auth.users` (managed by Supabase Auth) is the "users" entity.
create extension if not exists pg_trgm;

create type public.visibility as enum ('public', 'unlisted', 'private');
create type public.note_status as enum ('published', 'flagged', 'rejected', 'removed');
create type public.doc_type as enum ('lecture_notes', 'summary', 'question_bank', 'lab_report', 'assignment', 'slides', 'book_notes', 'other');
create type public.term as enum ('semester_1','semester_2','semester_3','semester_4','semester_5','semester_6','semester_7','semester_8','semester_9','semester_10','semester_11','semester_12','spring','summer','fall','annual');
create type public.report_reason as enum ('copyright', 'inappropriate', 'spam', 'wrong_info', 'other');
create type public.report_status as enum ('open', 'resolved', 'dismissed');
create type public.app_role as enum ('student', 'admin');

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  kind text not null default 'university' check (kind in ('university','college','school','other')),
  city text check (char_length(city) <= 80),
  country text not null default 'BD' check (char_length(country) = 2)
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$')
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text not null default '' check (char_length(description) <= 300)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete restrict,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  code text not null default '' check (char_length(code) <= 30),
  name text not null check (char_length(name) between 1 and 160)
);
create unique index courses_unique on public.courses (institution_id, subject_id, lower(code), lower(name));

-- Public profile. No email or other private fields live here.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 100),
  bio text not null default '' check (char_length(bio) <= 600),
  institution_id uuid references public.institutions(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  academic_year text not null default '' check (char_length(academic_year) <= 40),
  interests text[] not null default '{}' check (cardinality(interests) <= 12),
  avatar_path text,
  created_at timestamptz not null default now()
);

-- Roles live apart from profiles so no user-writable row ever carries privilege.
create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  suspended boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 4 and 160),
  description text not null check (char_length(description) between 20 and 4000),
  institution_id uuid not null references public.institutions(id) on delete restrict,
  department_id uuid not null references public.departments(id) on delete restrict,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  course_id uuid not null references public.courses(id) on delete restrict,
  academic_year int not null check (academic_year between 1990 and 2100),
  term public.term not null,
  topic text not null check (char_length(topic) between 2 and 160),
  language text not null check (language in ('en','bn','mixed','other')),
  doc_type public.doc_type not null,
  visibility public.visibility not null default 'public',
  status public.note_status not null default 'published',
  allow_download boolean not null default true,
  rights_confirmed boolean not null check (rights_confirmed),
  download_count int not null default 0,
  view_count int not null default 0,
  bookmark_count int not null default 0,
  rating_count int not null default 0,
  rating_avg numeric(3,2) not null default 0,
  search tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_search_idx on public.notes using gin (search);
create index notes_title_trgm on public.notes using gin (title gin_trgm_ops);
create index notes_listing_idx on public.notes (created_at desc) where visibility = 'public' and status = 'published';
create index notes_owner_idx on public.notes (owner_id, created_at desc);
create index notes_institution_idx on public.notes (institution_id);
create index notes_department_idx on public.notes (department_id);
create index notes_subject_idx on public.notes (subject_id);
create index notes_course_idx on public.notes (course_id);

-- Storage paths are server-only (see grants): clients never choose which object a note points at.
create table public.note_files (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null unique references public.notes(id) on delete cascade,
  storage_path text not null unique,
  thumb_path text,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  page_count int check (page_count > 0),
  sha256 text not null,
  created_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name = lower(name) and char_length(name) between 2 and 40)
);
create table public.note_tags (
  note_id uuid not null references public.notes(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (note_id, tag_id)
);
create index note_tags_tag_idx on public.note_tags (tag_id);

create table public.bookmarks (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, note_id)
);
create index bookmarks_note_idx on public.bookmarks (note_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 400),
  visibility public.visibility not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collections_owner_idx on public.collections (owner_id);

create table public.collection_notes (
  collection_id uuid not null references public.collections(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, note_id)
);
create index collection_notes_note_idx on public.collection_notes (note_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (note_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 1500),
  created_at timestamptz not null default now()
);
create index comments_note_idx on public.comments (note_id, created_at);

create table public.downloads (
  id bigint generated always as identity primary key,
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  visitor_key text not null,
  day date not null default current_date,
  created_at timestamptz not null default now(),
  unique (note_id, visitor_key, day)
);
create index downloads_user_idx on public.downloads (user_id, created_at desc);
create index downloads_recent_idx on public.downloads (created_at desc);

create table public.note_views (
  user_id uuid not null references public.profiles(id) on delete cascade,
  note_id uuid not null references public.notes(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, note_id)
);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  note_id uuid references public.notes(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reason public.report_reason not null,
  details text not null default '' check (char_length(details) <= 2000),
  status public.report_status not null default 'open',
  resolution text not null default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (num_nonnulls(note_id, comment_id) = 1)
);
create unique index reports_once_note on public.reports (reporter_id, note_id) where status = 'open' and note_id is not null;
create unique index reports_once_comment on public.reports (reporter_id, comment_id) where status = 'open' and comment_id is not null;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  message text not null,
  link text not null check (link like '/%'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- Contact form and rights-holder notices (also usable without an account).
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 200),
  topic text not null check (topic in ('general','copyright','privacy','account')),
  message text not null check (char_length(message) between 10 and 4000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.moderation_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table public.rate_events (
  bucket text not null,
  created_at timestamptz not null default now()
);
create index rate_events_idx on public.rate_events (bucket, created_at);
