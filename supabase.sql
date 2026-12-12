-- Jalankan sekali di Supabase > SQL Editor.
create table public.entries (
  id uuid primary key,
  type text not null check (type in ('photo','video','wishes')),
  guest_name text not null check (char_length(guest_name) between 1 and 60),
  message text check (char_length(message) <= 500),
  visibility text not null default 'public' check (visibility in ('public','private')),
  media_path text check (media_path like id::text || '/media.%'),
  audio_path text check (audio_path like id::text || '/audio.%'),
  created_at timestamptz not null default now()
);

-- Daftar akun mempelai
create table public.admins (user_id uuid primary key references auth.users on delete cascade);

alter table public.entries enable row level security;
alter table public.admins enable row level security;

create policy "lihat akun sendiri" on public.admins for select to authenticated
  using (user_id = auth.uid());
create policy "tamu kirim" on public.entries for insert to anon, authenticated
  with check (true);
create policy "baca publik" on public.entries for select to anon, authenticated
  using (visibility = 'public');
create policy "mempelai baca semua" on public.entries for select to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()));

-- Bucket PRIVAT, maksimal 25 MB per file
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kenangan','kenangan', false, 26214400,
  array['image/jpeg','video/mp4','video/webm','video/quicktime','audio/mp4','audio/webm']);

create policy "tamu unggah" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'kenangan');
create policy "baca file publik" on storage.objects for select to anon, authenticated
  using (bucket_id = 'kenangan' and exists (
    select 1 from public.entries e
    where e.visibility = 'public' and storage.objects.name in (e.media_path, e.audio_path)));
create policy "mempelai baca file" on storage.objects for select to authenticated
  using (bucket_id = 'kenangan' and exists (select 1 from public.admins a where a.user_id = auth.uid()));
