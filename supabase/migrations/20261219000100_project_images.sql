-- Immutable blobs are scoped by the same authenticated project owner as snapshots.
-- Undo and other nodes can still reference old bytes. Project deletion removes all.
create table public.project_images (
  owner_id text not null,
  project_id text not null,
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  content text not null check (octet_length(content) between 60 and 5592408),
  primary key (owner_id, project_id, digest),
  foreign key (project_id, owner_id) references public.projects(id, owner_id) on delete cascade,
  constraint project_images_digest check (
    encode(sha256(decode(content,'base64')),'hex') = digest
    and substring(decode(content,'base64') from 1 for 8) = decode('89504e470d0a1a0a','hex')
  )
);
alter table public.project_images enable row level security;
revoke all on public.project_images from public, anon, authenticated;
grant select, insert on public.project_images to authenticated;
create policy project_images_read on public.project_images for select to authenticated
  using (owner_id = (select auth.jwt()->>'sub'));
create policy project_images_add on public.project_images for insert to authenticated
  with check (owner_id = (select auth.jwt()->>'sub'));
