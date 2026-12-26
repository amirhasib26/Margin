-- Functions and triggers. Every SECURITY DEFINER function pins search_path.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = 'admin' and not suspended)
$$;

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and exists (select 1 from user_roles where user_id = auth.uid() and not suspended)
$$;

-- New auth user -> profile + role row. The role is never read from user metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Student'), 100));
  insert into user_roles (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- search document ----------
create or replace function public.note_search_vector(n public.notes) returns tsvector
language sql stable security definer set search_path = public as $$
  with parts as (
    select n.title as a,
           concat_ws(' ', n.topic,
             (select name from subjects where id = n.subject_id),
             (select concat_ws(' ', code, replace(code, '-', ''), replace(code, ' ', ''), name) from courses where id = n.course_id),
             (select string_agg(t.name, ' ') from note_tags nt join tags t on t.id = nt.tag_id where nt.note_id = n.id)) as b,
           n.description as c
  )
  select setweight(to_tsvector('english', a) || to_tsvector('simple', a), 'A')
      || setweight(to_tsvector('english', b) || to_tsvector('simple', b), 'B')
      || setweight(to_tsvector('english', c) || to_tsvector('simple', c), 'C')
  from parts
$$;

create or replace function public.notes_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.title, new.description, new.topic, new.subject_id, new.course_id)
       is distinct from (old.title, old.description, old.topic, old.subject_id, old.course_id) then
    new.updated_at := now();
  end if;
  new.search := note_search_vector(new);
  return new;
end $$;
create trigger notes_search before insert or update on public.notes for each row execute function public.notes_before_write();

create or replace function public.touch_note_search() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update notes set search = null where id = coalesce(new.note_id, old.note_id);
  return null;
end $$;
create trigger note_tags_search after insert or delete on public.note_tags for each row execute function public.touch_note_search();

-- Renaming a subject or course in the admin panel must refresh the index.
create or replace function public.touch_catalog_search() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'subjects' then update notes set search = null where subject_id = new.id;
  else update notes set search = null where course_id = new.id; end if;
  return null;
end $$;
create trigger subjects_search after update on public.subjects for each row execute function public.touch_catalog_search();
create trigger courses_search after update on public.courses for each row execute function public.touch_catalog_search();

-- ---------- counters (never client-writable) ----------
create or replace function public.sync_bookmark_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update notes set bookmark_count = (select count(*) from bookmarks where note_id = coalesce(new.note_id, old.note_id))
   where id = coalesce(new.note_id, old.note_id);
  return null;
end $$;
create trigger bookmarks_count after insert or delete on public.bookmarks for each row execute function public.sync_bookmark_count();

create or replace function public.sync_rating() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update notes set
    rating_count = (select count(*) from reviews where note_id = coalesce(new.note_id, old.note_id)),
    rating_avg = coalesce((select round(avg(rating), 2) from reviews where note_id = coalesce(new.note_id, old.note_id)), 0)
   where id = coalesce(new.note_id, old.note_id);
  return null;
end $$;
create trigger reviews_rating after insert or update or delete on public.reviews for each row execute function public.sync_rating();

-- ---------- rate limiting ----------
create or replace function public.consume_rate_limit(p_bucket text, p_limit int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare used int;
begin
  perform pg_advisory_xact_lock(hashtext(p_bucket));
  delete from rate_events where bucket = p_bucket and created_at < now() - make_interval(secs => p_window_seconds);
  select count(*) into used from rate_events where bucket = p_bucket;
  if used >= p_limit then return false; end if;
  insert into rate_events (bucket) values (p_bucket);
  return true;
end $$;

-- Enforced in the database so calling the REST API directly cannot bypass it.
create or replace function public.throttle_writes() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int := tg_argv[0]::int;
begin
  if auth.uid() is not null and not consume_rate_limit(tg_table_name || ':' || auth.uid(), lim, 3600) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger reviews_throttle before insert on public.reviews for each row execute function public.throttle_writes('30');
create trigger comments_throttle before insert on public.comments for each row execute function public.throttle_writes('40');
create trigger reports_throttle before insert on public.reports for each row execute function public.throttle_writes('15');
create trigger follows_throttle before insert on public.follows for each row execute function public.throttle_writes('100');
create trigger collections_throttle before insert on public.collections for each row execute function public.throttle_writes('30');

-- Replies are one level deep and must belong to the same note.
create or replace function public.check_comment_parent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.parent_id is not null and not exists (
      select 1 from comments where id = new.parent_id and note_id = new.note_id and parent_id is null) then
    raise exception 'INVALID_PARENT';
  end if;
  return new;
end $$;
create trigger comments_parent before insert on public.comments for each row execute function public.check_comment_parent();

-- Three separate open reports hide a note until a moderator looks at it.
create or replace function public.auto_flag() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.note_id is not null and
     (select count(distinct reporter_id) from reports where note_id = new.note_id and status = 'open') >= 3 then
    update notes set status = 'flagged' where id = new.note_id and status = 'published';
  end if;
  return null;
end $$;
create trigger reports_auto_flag after insert on public.reports for each row execute function public.auto_flag();

-- ---------- notifications ----------
create or replace function public.notify(p_user uuid, p_kind text, p_message text, p_link text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, message, link) values (p_user, p_kind, left(p_message, 300), p_link)
$$;

create or replace function public.on_follow() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform notify(new.followee_id, 'follow', (select full_name from profiles where id = new.follower_id) || ' followed you', '/u/' || new.follower_id);
  return null;
end $$;
create trigger follows_notify after insert on public.follows for each row execute function public.on_follow();

create or replace function public.on_review() returns trigger language plpgsql security definer set search_path = public as $$
declare n notes;
begin
  select * into n from notes where id = new.note_id;
  if n.owner_id <> new.user_id then
    perform notify(n.owner_id, 'review', (select full_name from profiles where id = new.user_id) || ' reviewed “' || n.title || '”', '/notes/' || n.id || '#reviews');
  end if;
  return null;
end $$;
create trigger reviews_notify after insert on public.reviews for each row execute function public.on_review();

create or replace function public.on_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare n notes; parent_author uuid; who text;
begin
  select * into n from notes where id = new.note_id;
  select full_name into who from profiles where id = new.user_id;
  if new.parent_id is not null then
    select user_id into parent_author from comments where id = new.parent_id;
    if parent_author <> new.user_id then
      perform notify(parent_author, 'reply', who || ' replied to you on “' || n.title || '”', '/notes/' || n.id || '#discussion');
    end if;
  end if;
  if n.owner_id <> new.user_id and n.owner_id is distinct from parent_author then
    perform notify(n.owner_id, 'comment', who || ' commented on “' || n.title || '”', '/notes/' || n.id || '#discussion');
  end if;
  return null;
end $$;
create trigger comments_notify after insert on public.comments for each row execute function public.on_comment();

create or replace function public.on_note_publish() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.visibility = 'public' and new.status = 'published' then
    insert into notifications (user_id, kind, message, link)
    select f.follower_id, 'new_note', left(p.full_name || ' shared “' || new.title || '”', 300), '/notes/' || new.id
      from follows f join profiles p on p.id = f.followee_id where f.followee_id = new.owner_id;
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    perform notify(new.owner_id, 'moderation',
      'A moderator changed the status of “' || new.title || '” to ' ||
      case new.status when 'published' then 'published' when 'flagged' then 'under review' else new.status::text end,
      '/dashboard/notes');
  end if;
  return null;
end $$;
create trigger notes_notify after insert or update of status on public.notes for each row execute function public.on_note_publish();

-- ---------- access by link ----------
-- Unlisted notes are deliberately invisible to table reads (they could be enumerated).
-- This returns one note only to a caller who already knows its unguessable id.
create or replace function public.can_view_note(n public.notes) returns boolean
language sql stable security definer set search_path = public as $$
  select (n.status = 'published' and n.visibility in ('public', 'unlisted'))
      or n.owner_id = auth.uid()
      or is_admin()
$$;

create or replace function public.get_note(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(n) - 'search' - 'rights_confirmed' || jsonb_build_object(
    'owner', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_path', p.avatar_path, 'bio', p.bio),
    'institution', jsonb_build_object('name', i.name, 'slug', i.slug),
    'department', jsonb_build_object('name', d.name),
    'subject', jsonb_build_object('name', s.name, 'slug', s.slug),
    'course', jsonb_build_object('code', c.code, 'name', c.name),
    'file', jsonb_build_object('file_name', f.file_name, 'mime_type', f.mime_type, 'size_bytes', f.size_bytes,
                               'page_count', f.page_count, 'has_thumb', f.thumb_path is not null),
    'tags', coalesce((select jsonb_agg(t.name order by t.name) from note_tags nt join tags t on t.id = nt.tag_id where nt.note_id = n.id), '[]'::jsonb))
  from notes n
  join profiles p on p.id = n.owner_id
  join institutions i on i.id = n.institution_id
  join departments d on d.id = n.department_id
  join subjects s on s.id = n.subject_id
  join courses c on c.id = n.course_id
  join note_files f on f.note_id = n.id
  where n.id = p_id and can_view_note(n)
$$;

-- Reviews and discussion for a note the caller may view (including unlisted ones).
create or replace function public.note_feedback(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from notes n where n.id = p_id and can_view_note(n)) then jsonb_build_object(
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'rating', r.rating, 'body', r.body, 'created_at', r.created_at,
        'user_id', p.id, 'full_name', p.full_name) order by r.created_at desc)
      from reviews r join profiles p on p.id = r.user_id where r.note_id = p_id), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'parent_id', m.parent_id, 'body', m.body, 'created_at', m.created_at,
        'user_id', p.id, 'full_name', p.full_name) order by m.created_at)
      from comments m join profiles p on p.id = m.user_id where m.note_id = p_id), '[]'::jsonb))
  end
$$;

create or replace function public.can_view_note_id(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from notes n where n.id = p_id and can_view_note(n))
$$;

-- ---------- listing / search (RLS applies: SECURITY INVOKER) ----------
create or replace view public.note_cards with (security_invoker = true) as
  select n.id, n.owner_id, n.title, n.topic, n.doc_type, n.language, n.visibility, n.status, n.allow_download,
         n.academic_year, n.term, n.download_count, n.bookmark_count, n.rating_avg, n.rating_count, n.created_at,
         n.institution_id, n.department_id, n.subject_id, n.course_id,
         p.full_name as owner_name, i.name as institution_name, s.name as subject_name, s.slug as subject_slug,
         c.code as course_code, c.name as course_name
    from notes n
    join profiles p on p.id = n.owner_id
    join institutions i on i.id = n.institution_id
    join subjects s on s.id = n.subject_id
    join courses c on c.id = n.course_id;

-- Card details that live in the server-only note_files table.
create or replace function public.note_file_facts(p_ids uuid[]) returns table (note_id uuid, mime_type text, page_count int, has_thumb boolean)
language sql stable security definer set search_path = public as $$
  select f.note_id, f.mime_type, f.page_count, f.thumb_path is not null
    from note_files f join notes n on n.id = f.note_id
   where f.note_id = any(p_ids) and can_view_note(n)
$$;

-- Popularity = real activity only: downloads x3 + saves x2 + reviews x2. "trending" counts the last 30 days.
create or replace function public.popularity(p_note uuid, p_since timestamptz) returns bigint
language sql stable security definer set search_path = public as $$
  select 3 * (select count(*) from downloads where note_id = p_note and created_at >= p_since)
       + 2 * (select count(*) from bookmarks where note_id = p_note and created_at >= p_since)
       + 2 * (select count(*) from reviews where note_id = p_note and created_at >= p_since)
$$;

create or replace function public.search_notes(
  p_q text default null, p_institution uuid default null, p_department uuid default null, p_subject uuid default null,
  p_course uuid default null, p_year int default null, p_term public.term default null, p_doc_type public.doc_type default null,
  p_language text default null, p_sort text default 'newest', p_limit int default 12, p_offset int default 0)
returns table (id uuid, total bigint)
language plpgsql stable set search_path = public as $$
#variable_conflict use_column
declare
  q text := nullif(trim(left(p_q, 120)), '');
  tsq tsquery;
begin
  if q is not null then
    -- every word must match; the last one may be a partial word
    select to_tsquery('simple', string_agg(w || ':*', ' & ')) into tsq
      from regexp_split_to_table(regexp_replace(q, '[&|!():*<>''"\\]', ' ', 'g'), '\s+') w where w <> '';
  end if;
  return query
  select n.id, count(*) over ()
    from notes n
   where n.visibility = 'public' and n.status = 'published'
     and (q is null or n.search @@ tsq or n.search @@ websearch_to_tsquery('english', q))
     and (p_institution is null or n.institution_id = p_institution)
     and (p_department is null or n.department_id = p_department)
     and (p_subject is null or n.subject_id = p_subject)
     and (p_course is null or n.course_id = p_course)
     and (p_year is null or n.academic_year = p_year)
     and (p_term is null or n.term = p_term)
     and (p_doc_type is null or n.doc_type = p_doc_type)
     and (p_language is null or n.language = p_language)
   order by
     case when p_sort = 'relevance' and q is not null then ts_rank(n.search, coalesce(tsq, ''::tsquery)) end desc nulls last,
     case when p_sort = 'downloads' then n.download_count end desc nulls last,
     case when p_sort = 'rating' then n.rating_avg end desc nulls last,
     case when p_sort = 'rating' then n.rating_count end desc nulls last,
     case when p_sort = 'popular' then popularity(n.id, '-infinity') end desc nulls last,
     n.created_at desc, n.id
   limit least(greatest(p_limit, 1), 48) offset greatest(p_offset, 0);
end $$;

create or replace function public.trending_notes(p_limit int default 6) returns table (id uuid, score bigint)
language sql stable security definer set search_path = public as $$
  select n.id, popularity(n.id, now() - interval '30 days') as score
    from notes n
   where n.visibility = 'public' and n.status = 'published' and popularity(n.id, now() - interval '30 days') > 0
   order by score desc, n.created_at desc
   limit least(p_limit, 24)
$$;

create or replace function public.search_suggestions(p_q text) returns table (label text, kind text, href text)
language sql stable set search_path = public as $$
  with q as (select replace(replace(replace(trim(left(p_q, 80)), '\', '\\'), '%', '\%'), '_', '\_') as t)
  (select title, 'Note', '/notes/' || n.id from notes n, q
    where visibility = 'public' and status = 'published' and title ilike '%' || q.t || '%' order by download_count desc limit 4)
  union all
  (select name, 'Subject', '/subjects/' || slug from subjects, q where name ilike '%' || q.t || '%' order by name limit 3)
  union all
  (select name, 'Institution', '/institutions/' || slug from institutions, q where name ilike '%' || q.t || '%' order by name limit 3)
$$;

create or replace function public.platform_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'notes', (select count(*) from notes where visibility = 'public' and status = 'published'),
    'contributors', (select count(distinct owner_id) from notes where visibility = 'public' and status = 'published'),
    'institutions', (select count(distinct institution_id) from notes where visibility = 'public' and status = 'published'),
    'downloads', (select count(*) from downloads))
$$;

create or replace function public.catalog_counts() returns table (kind text, id uuid, notes bigint)
language sql stable set search_path = public as $$
  select 'subject', subject_id, count(*) from notes where visibility = 'public' and status = 'published' group by subject_id
  union all
  select 'institution', institution_id, count(*) from notes where visibility = 'public' and status = 'published' group by institution_id
$$;

create or replace function public.contributors(p_limit int default 12) returns table
  (id uuid, full_name text, avatar_path text, institution_name text, note_count bigint, downloads bigint, followers bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_path, i.name, count(n.id), coalesce(sum(n.download_count), 0)::bigint,
         (select count(*) from follows f where f.followee_id = p.id)
    from profiles p
    join notes n on n.owner_id = p.id and n.visibility = 'public' and n.status = 'published'
    join user_roles r on r.user_id = p.id and not r.suspended
    left join institutions i on i.id = p.institution_id
   group by p.id, i.name
   order by coalesce(sum(n.download_count), 0) + 2 * coalesce(sum(n.bookmark_count), 0) desc, count(n.id) desc, p.created_at
   limit least(p_limit, 48)
$$;

create or replace function public.follow_counts(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'followers', (select count(*) from follows where followee_id = p_user),
    'following', (select count(*) from follows where follower_id = p_user))
$$;

create or replace function public.my_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'uploaded', (select count(*) from notes where owner_id = auth.uid()),
    'saved', (select count(*) from bookmarks where user_id = auth.uid()),
    'collections', (select count(*) from collections where owner_id = auth.uid()),
    'downloads_of_mine', (select coalesce(sum(download_count), 0) from notes where owner_id = auth.uid()),
    'reviews_written', (select count(*) from reviews where user_id = auth.uid()),
    'comments_written', (select count(*) from comments where user_id = auth.uid()),
    'followers', (select count(*) from follows where followee_id = auth.uid()),
    'uploads_30d', (select count(*) from notes where owner_id = auth.uid() and created_at > now() - interval '30 days'))
$$;

-- ---------- server-only operations ----------
create or replace function public.record_download(p_note uuid, p_user uuid, p_visitor text) returns void
language plpgsql security definer set search_path = public as $$
declare added int;
begin
  insert into downloads (note_id, user_id, visitor_key) values (p_note, p_user, p_visitor) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then update notes set download_count = download_count + 1 where id = p_note; end if;
end $$;

-- ---------- admin ----------
create or replace function public.admin_set_user(p_user uuid, p_role public.app_role, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'CANNOT_CHANGE_SELF'; end if;
  update user_roles set role = p_role, suspended = p_suspended, updated_at = now() where user_id = p_user;
  insert into moderation_log (actor_id, action, target, detail)
  values (auth.uid(), 'set_user', p_user::text, p_role || case when p_suspended then ', suspended' else ', active' end);
end $$;

create or replace function public.admin_set_note_status(p_note uuid, p_status public.note_status, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update notes set status = p_status where id = p_note;
  insert into moderation_log (actor_id, action, target, detail) values (auth.uid(), 'note_' || p_status, p_note::text, left(p_reason, 500));
end $$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from profiles),
    'notes', (select count(*) from notes),
    'flagged', (select count(*) from notes where status = 'flagged'),
    'open_reports', (select count(*) from reports where status = 'open'),
    'open_messages', (select count(*) from contact_messages where not handled),
    'downloads', (select count(*) from downloads),
    'reviews', (select count(*) from reviews),
    'new_users_7d', (select count(*) from profiles where created_at > now() - interval '7 days'),
    'new_notes_7d', (select count(*) from notes where created_at > now() - interval '7 days'),
    'storage_bytes', (select coalesce(sum(size_bytes), 0) from note_files));
end $$;
