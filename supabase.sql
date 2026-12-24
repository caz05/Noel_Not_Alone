create table if not exists public.slots (
  frame text not null,
  slot integer not null check (slot between 0 and 8),
  path text not null,
  created_at timestamptz not null default now(),
  primary key (frame, slot)
);

alter table public.slots enable row level security;

drop policy if exists "slots_select_public" on public.slots;
create policy "slots_select_public"
  on public.slots for select
  to anon, authenticated
  using (true);

drop policy if exists "slots_insert_public" on public.slots;
create policy "slots_insert_public"
  on public.slots for insert
  to anon, authenticated
  with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'faces',
  'faces',
  true,
  5242880,
  array['image/png', 'image/jpeg']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "faces_upload_public" on storage.objects;
create policy "faces_upload_public"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'faces');

drop policy if exists "faces_read_public" on storage.objects;
create policy "faces_read_public"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'faces');
