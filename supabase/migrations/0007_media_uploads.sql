-- UpwardRole Migration 0007: Public Media Bucket & Media Columns for Posts, Messages & Ads
-- Safe to run multiple times (idempotent).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-media',
  'public-media',
  true,
  52428800, -- 50 MB max
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update set
  public = true,
  file_size_limit = 52428800;

-- Public read of media assets in public-media (avatars, posts, ad creatives)
drop policy if exists "public_media_read" on storage.objects;
create policy "public_media_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'public-media');

-- Authenticated users may upload/manage ONLY inside their own folder ({auth.uid()}/...)
drop policy if exists "public_media_owner_insert" on storage.objects;
create policy "public_media_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'public-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "public_media_owner_delete" on storage.objects;
create policy "public_media_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'public-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Media metadata columns on community_posts & messages
alter table public.community_posts
  add column if not exists media_type text check (media_type in ('image', 'video'));

alter table public.messages
  add column if not exists attachment_url text,
  add column if not exists attachment_type text check (attachment_type in ('image', 'video', 'document')),
  add column if not exists attachment_name text;
