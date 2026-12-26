-- Both buckets are private and have NO client policies: every read and write is authorised by the
-- application server (upload tickets, /api/files, /api/thumb, /api/avatar). The bucket limits below
-- are a second line of defence behind the server's byte-level checks.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('notes', 'notes', false, 26214400, array['application/pdf','image/png','image/jpeg','image/webp',
   'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
   'application/vnd.openxmlformats-officedocument.presentationml.presentation']),
 ('avatars', 'avatars', false, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
