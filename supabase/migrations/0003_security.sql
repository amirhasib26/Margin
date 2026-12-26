-- Deny by default, then grant exactly what each role needs. RLS narrows the rows.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

do $$
declare t text;
begin
  foreach t in array array['institutions','departments','subjects','courses','profiles','user_roles','notes','note_files','tags',
    'note_tags','bookmarks','collections','collection_notes','reviews','comments','downloads','note_views','follows','reports',
    'notifications','contact_messages','moderation_log','rate_events'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- catalogue: everyone reads, admins manage
grant select on institutions, departments, subjects, courses, tags, note_tags, profiles, notes, note_cards to anon, authenticated;
grant insert, update, delete on institutions, departments, subjects to authenticated;
create policy read_all on institutions for select using (true);
create policy admin_write on institutions for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on departments for select using (true);
create policy admin_write on departments for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on subjects for select using (true);
create policy admin_write on subjects for all to authenticated using (is_admin()) with check (is_admin());
create policy read_all on courses for select using (true);
create policy read_all on tags for select using (true);
create policy read_visible on note_tags for select using (exists (select 1 from notes n where n.id = note_id));

create policy read_all on profiles for select using (true);
grant update (full_name, bio, institution_id, department_id, academic_year, interests) on profiles to authenticated;
create policy own_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

grant select on user_roles to authenticated;
create policy own_or_admin on user_roles for select to authenticated using (user_id = auth.uid() or is_admin());

-- notes: only public+published rows are listable. Inserts happen server-side after file verification.
create policy read_listed on notes for select using (
  (visibility = 'public' and status = 'published') or owner_id = auth.uid() or is_admin());
grant update (title, description, topic, department_id, academic_year, term, language, doc_type, visibility, allow_download) on notes to authenticated;
create policy own_update on notes for update to authenticated
  using (owner_id = auth.uid() and is_active()) with check (owner_id = auth.uid());
-- Deletion goes through the server so the stored file is removed too.

grant select, delete on bookmarks to authenticated;
grant insert (note_id) on bookmarks to authenticated;
create policy own_read on bookmarks for select to authenticated using (user_id = auth.uid());
create policy own_insert on bookmarks for insert to authenticated with check (user_id = auth.uid() and is_active() and can_view_note_id(note_id));
create policy own_delete on bookmarks for delete to authenticated using (user_id = auth.uid());

grant select on collections, collection_notes to anon, authenticated;
grant insert (name, description, visibility), update (name, description, visibility, updated_at), delete on collections to authenticated;
create policy read_shared on collections for select using (visibility = 'public' or owner_id = auth.uid());
create policy own_insert on collections for insert to authenticated with check (owner_id = auth.uid() and is_active());
create policy own_update on collections for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy own_delete on collections for delete to authenticated using (owner_id = auth.uid());

grant insert (collection_id, note_id), delete on collection_notes to authenticated;
create policy read_via_collection on collection_notes for select using (exists (select 1 from collections c where c.id = collection_id));
create policy own_insert on collection_notes for insert to authenticated with check (
  is_active() and can_view_note_id(note_id) and exists (select 1 from collections c where c.id = collection_id and c.owner_id = auth.uid()));
create policy own_delete on collection_notes for delete to authenticated
  using (exists (select 1 from collections c where c.id = collection_id and c.owner_id = auth.uid()));

grant select on reviews, comments to anon, authenticated;
grant insert (note_id, rating, body), update (rating, body, updated_at), delete on reviews to authenticated;
create policy read_listed on reviews for select using (exists (select 1 from notes n where n.id = note_id) or user_id = auth.uid());
create policy own_insert on reviews for insert to authenticated with check (
  user_id = auth.uid() and is_active() and can_view_note_id(note_id)
  and not exists (select 1 from notes n where n.id = note_id and n.owner_id = auth.uid()));
create policy own_update on reviews for update to authenticated using (user_id = auth.uid() and is_active()) with check (user_id = auth.uid());
create policy own_delete on reviews for delete to authenticated using (user_id = auth.uid() or is_admin());

grant insert (note_id, parent_id, body), delete on comments to authenticated;
create policy read_listed on comments for select using (exists (select 1 from notes n where n.id = note_id) or user_id = auth.uid());
create policy own_insert on comments for insert to authenticated with check (user_id = auth.uid() and is_active() and can_view_note_id(note_id));
create policy own_delete on comments for delete to authenticated using (user_id = auth.uid() or is_admin());

grant select on downloads, note_views to authenticated;
create policy own_read on downloads for select to authenticated using (user_id = auth.uid());
create policy own_read on note_views for select to authenticated using (user_id = auth.uid());
grant insert, update on note_views to authenticated;
create policy own_insert on note_views for insert to authenticated with check (user_id = auth.uid() and can_view_note_id(note_id));
create policy own_update on note_views for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, delete on follows to authenticated;
grant insert (followee_id) on follows to authenticated;
create policy own_read on follows for select to authenticated using (follower_id = auth.uid() or followee_id = auth.uid());
create policy own_insert on follows for insert to authenticated with check (follower_id = auth.uid() and is_active());
create policy own_delete on follows for delete to authenticated using (follower_id = auth.uid());

grant select on reports to authenticated;
grant insert (note_id, comment_id, reason, details), update (status, resolution, resolved_at) on reports to authenticated;
create policy own_or_admin_read on reports for select to authenticated using (reporter_id = auth.uid() or is_admin());
create policy own_insert on reports for insert to authenticated with check (
  reporter_id = auth.uid() and is_active() and (note_id is null or can_view_note_id(note_id)));
create policy admin_update on reports for update to authenticated using (is_admin()) with check (is_admin());

grant select, delete on notifications to authenticated;
grant update (read_at) on notifications to authenticated;
create policy own_read on notifications for select to authenticated using (user_id = auth.uid());
create policy own_update on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_delete on notifications for delete to authenticated using (user_id = auth.uid());

grant select, update (handled) on contact_messages to authenticated;
create policy admin_read on contact_messages for select to authenticated using (is_admin());
create policy admin_update on contact_messages for update to authenticated using (is_admin()) with check (is_admin());

grant select on moderation_log to authenticated;
create policy admin_read on moderation_log for select to authenticated using (is_admin());

-- functions callable from the public API
grant execute on function is_admin(), is_active(), can_view_note_id(uuid), get_note(uuid), note_feedback(uuid), note_file_facts(uuid[]),
  search_notes(text,uuid,uuid,uuid,uuid,int,term,doc_type,text,text,int,int), popularity(uuid,timestamptz), trending_notes(int),
  search_suggestions(text), platform_stats(), catalog_counts(), contributors(int), follow_counts(uuid)
  to anon, authenticated;
grant execute on function my_stats(), admin_set_user(uuid,app_role,boolean), admin_set_note_status(uuid,note_status,text), admin_stats()
  to authenticated;

-- A collection opened by link: public and unlisted ones are readable by id, private only by the owner.
-- Unlisted or private notes never appear to anyone but their own uploader, so a shared list cannot leak them.
create or replace function public.get_collection(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'description', c.description, 'visibility', c.visibility,
    'owner_id', c.owner_id, 'owner_name', p.full_name,
    'note_ids', coalesce((select jsonb_agg(n.id order by cn.added_at desc) from collection_notes cn join notes n on n.id = cn.note_id
       where cn.collection_id = c.id and ((n.visibility = 'public' and n.status = 'published') or n.owner_id = auth.uid()
         or (c.owner_id = auth.uid() and n.visibility = 'unlisted' and n.status = 'published'))), '[]'::jsonb))
  from collections c join profiles p on p.id = c.owner_id
  where c.id = p_id and (c.visibility in ('public','unlisted') or c.owner_id = auth.uid())
$$;
revoke all on function public.get_collection(uuid) from public;
grant execute on function public.get_collection(uuid) to anon, authenticated, service_role;
