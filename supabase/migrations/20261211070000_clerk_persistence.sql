-- Quil + Clerk + Supabase database foundation
--
-- Prerequisite:
-- 1. Configure Clerk's Supabase integration in the Clerk Dashboard.
-- 2. Add Clerk as a Third-Party Auth provider in Supabase.
-- 3. Ensure Clerk session tokens contain role = 'authenticated'.
--
-- Clerk user IDs are strings such as user_..., so owner_id is text.
-- Do not replace this with uuid/auth.users: Clerk users are not rows in
-- Supabase's auth.users table.

create table if not exists public.projects (
  id text primary key,
  owner_id text not null,
  name text not null default '',
  schema_version integer not null check (schema_version >= 0),
  rev bigint not null default 0 check (rev >= 0),
  state jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint projects_id_length check (char_length(id) between 1 and 128),
  constraint projects_name_length check (char_length(name) <= 200),
  constraint projects_owner_key unique (id, owner_id)
);

create table if not exists public.project_ops (
  project_id text not null,
  owner_id text not null,
  seq bigint not null check (seq >= 1),
  command_id text not null,
  base_rev bigint not null check (base_rev >= 0),
  command jsonb not null,
  client_timestamp timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (project_id, seq),
  unique (project_id, command_id),
  constraint project_ops_command_id_length
    check (char_length(command_id) between 1 and 128),
  constraint project_ops_project_owner_fk
    foreign key (project_id, owner_id)
    references public.projects (id, owner_id)
    on delete cascade
);

create table if not exists public.project_snapshots (
  project_id text not null,
  owner_id text not null,
  rev bigint not null check (rev >= 0),
  schema_version integer not null check (schema_version >= 0),
  state jsonb not null,
  checksum bigint not null check (checksum >= 0),
  created_at timestamptz not null default now(),
  primary key (project_id, rev),
  constraint project_snapshots_project_owner_fk
    foreign key (project_id, owner_id)
    references public.projects (id, owner_id)
    on delete cascade
);

-- Upgrade main's earlier Supabase-Auth schema as well as supporting a fresh
-- Clerk-first install. Existing UUID subjects are preserved as text; Supabase
-- Auth JWT `sub` values remain compatible, while Clerk `user_...` IDs now fit.
alter table public.projects drop constraint if exists projects_owner_id_fkey;
alter table public.project_ops drop constraint if exists project_ops_owner_id_fkey;
alter table public.project_snapshots drop constraint if exists project_snapshots_owner_id_fkey;
alter table public.project_ops drop constraint if exists project_ops_project_owner_fk;
alter table public.project_snapshots drop constraint if exists project_snapshots_project_owner_fk;

-- The original auth.uid()-based policies reference UUID owner_id columns, so
-- remove them before changing those column types.
drop policy if exists "owners can read projects" on public.projects;
drop policy if exists "owners can create projects" on public.projects;
drop policy if exists "owners can update projects" on public.projects;
drop policy if exists "owners can delete projects" on public.projects;
drop policy if exists "owners can read project ops" on public.project_ops;
drop policy if exists "owners can read project snapshots" on public.project_snapshots;

alter table public.projects alter column owner_id type text using owner_id::text;
alter table public.project_ops alter column owner_id type text using owner_id::text;
alter table public.project_snapshots alter column owner_id type text using owner_id::text;

create unique index if not exists projects_id_owner_uidx
  on public.projects (id, owner_id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'project_ops_project_owner_fk') then
    alter table public.project_ops add constraint project_ops_project_owner_fk
      foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'project_snapshots_project_owner_fk') then
    alter table public.project_snapshots add constraint project_snapshots_project_owner_fk
      foreign key (project_id, owner_id) references public.projects (id, owner_id) on delete cascade;
  end if;
end;
$$;

create index if not exists projects_owner_updated_idx
  on public.projects (owner_id, updated_at desc);
create index if not exists project_ops_project_seq_idx
  on public.project_ops (project_id, seq);
create index if not exists project_snapshots_project_rev_idx
  on public.project_snapshots (project_id, rev desc);

-- RLS is the database authorization boundary. The Clerk session token is
-- accepted by Supabase as role authenticated and its subject is auth.jwt()->>'sub'.
alter table public.projects enable row level security;
alter table public.project_ops enable row level security;
alter table public.project_snapshots enable row level security;

create policy "projects_owner_select"
  on public.projects for select to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'));

create policy "projects_owner_delete"
  on public.projects for delete to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'));

create policy "project_ops_owner_select"
  on public.project_ops for select to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'));

create policy "project_snapshots_owner_select"
  on public.project_snapshots for select to authenticated
  using (owner_id = (select auth.jwt() ->> 'sub'));

-- No direct browser INSERT/UPDATE grants are provided for projects or ops.
-- The RPCs below authenticate the caller, validate input, and perform writes
-- atomically. Anon receives no table or function access.
revoke all on public.projects from anon, authenticated;
revoke all on public.project_ops from anon, authenticated;
revoke all on public.project_snapshots from anon, authenticated;

grant select, delete on public.projects to authenticated;
grant select on public.project_ops to authenticated;
grant select on public.project_snapshots to authenticated;

create or replace function public.create_project(
  p_project_id text,
  p_name text,
  p_schema_version integer,
  p_state jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id text := (select auth.jwt() ->> 'sub');
begin
  if v_owner_id is null or v_owner_id = '' then
    raise exception 'not authenticated' using errcode = 'P0001';
  end if;
  if p_project_id is null or char_length(p_project_id) not between 1 and 128
     or p_name is null or char_length(p_name) > 200
     or p_schema_version is null or p_schema_version < 0
     or p_state is null or jsonb_typeof(p_state) <> 'object'
     or octet_length(p_state::text) > 200000 then
    raise exception 'invalid project payload' using errcode = 'P0001';
  end if;

  insert into public.projects (id, owner_id, name, schema_version, state)
  values (p_project_id, v_owner_id, p_name, p_schema_version, p_state);
end;
$$;

revoke all on function public.create_project(text, text, integer, jsonb) from public;
grant execute on function public.create_project(text, text, integer, jsonb) to authenticated;

create or replace function public.append_project_ops(
  p_project_id text,
  p_expected_rev bigint,
  p_ops jsonb,
  p_snapshot jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id text := (select auth.jwt() ->> 'sub');
  v_project public.projects%rowtype;
  v_op jsonb;
  v_command_type text;
  v_seq bigint;
  v_command_id text;
  v_accepted text[] := array[]::text[];
begin
  if v_owner_id is null or v_owner_id = '' then
    raise exception 'not authenticated' using errcode = 'P0001';
  end if;
  if p_expected_rev is null or p_expected_rev < 0
     or p_project_id is null or char_length(p_project_id) not between 1 and 128
     or p_ops is null or jsonb_typeof(p_ops) <> 'array'
     or jsonb_array_length(p_ops) < 1
     or jsonb_array_length(p_ops) > 100
     or p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or octet_length(p_ops::text) + octet_length(p_snapshot::text) > 200000 then
    raise exception 'invalid or oversized append payload' using errcode = 'P0001';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id and owner_id = v_owner_id
  for update;

  if not found then
    raise exception 'project not found or forbidden' using errcode = 'P0001';
  end if;
  if v_project.rev <> p_expected_rev then
    raise exception 'stale base revision: expected %, actual %',
      p_expected_rev, v_project.rev using errcode = 'P0001';
  end if;

  v_seq := v_project.rev;
  for v_op in select value from jsonb_array_elements(p_ops) loop
    if jsonb_typeof(v_op) is distinct from 'object'
       or jsonb_typeof(v_op->'command_id') is distinct from 'string'
       or jsonb_typeof(v_op->'base_rev') is distinct from 'number'
       or jsonb_typeof(v_op->'command') is distinct from 'object'
       or char_length(v_op->>'command_id') not between 1 and 128
       or jsonb_typeof(v_op->'command'->'type') is distinct from 'string'
       or char_length(v_op->'command'->>'type') not between 1 and 64
       or jsonb_typeof(v_op->'command'->'commandId') is distinct from 'string'
       or v_op->'command'->>'commandId' <> v_op->>'command_id'
       or (v_op->>'base_rev')::numeric < 0
       or trunc((v_op->>'base_rev')::numeric) <> (v_op->>'base_rev')::numeric
       or exists (
         select 1 from jsonb_object_keys(v_op) as envelope(key)
         where envelope.key <> all(array['command_id', 'base_rev', 'command', 'client_timestamp']::text[])
       ) then
      raise exception 'invalid operation payload' using errcode = 'P0001';
    end if;
    v_command_type := v_op->'command'->>'type';
    if v_command_type not in (
      'set_property', 'add_element', 'add_section', 'remove_element', 'move_element',
      'apply_candidate', 'record_candidate', 'supersede_decision', 'undo', 'redo', 'batch',
      'set_brief', 'set_intake_answer', 'apply_intake_update', 'set_intake_slot',
      'edit_intake_fact', 'confirm_intake', 'edit_page_spec', 'approve_page_spec',
      'add_page', 'remove_page', 'rename_page', 'set_starting_page', 'set_page_spec',
      'instantiate_spec_skeleton'
    ) then
      raise exception 'unsupported operation command type' using errcode = 'P0001';
    end if;
    if v_op->'command' ? 'baseRev' and (
      jsonb_typeof(v_op->'command'->'baseRev') is distinct from 'number'
      or (v_op->'command'->>'baseRev')::numeric <> (v_op->>'base_rev')::numeric
    ) then
      raise exception 'operation and command revisions do not match' using errcode = 'P0001';
    end if;
    if v_op->>'client_timestamp' is not null
       and jsonb_typeof(v_op->'client_timestamp') <> 'string' then
      raise exception 'invalid client timestamp' using errcode = 'P0001';
    end if;

    v_command_id := v_op->>'command_id';
    if not exists (
      select 1 from public.project_ops
      where project_id = p_project_id and command_id = v_command_id
    ) then
      v_seq := v_seq + 1;
      insert into public.project_ops (
        project_id, owner_id, seq, command_id, base_rev, command, client_timestamp
      ) values (
        p_project_id,
        v_owner_id,
        v_seq,
        v_command_id,
        (v_op->>'base_rev')::bigint,
        v_op->'command',
        coalesce((v_op->>'client_timestamp')::timestamptz, now())
      );
      v_accepted := array_append(v_accepted, v_command_id);
    end if;
  end loop;

  update public.projects
  set state = p_snapshot,
      rev = v_seq,
      updated_at = now()
  where id = p_project_id and owner_id = v_owner_id;

  return jsonb_build_object(
    'project_id', p_project_id,
    'new_rev', v_seq,
    'accepted_command_ids', to_jsonb(v_accepted)
  );
end;
$$;

revoke all on function public.append_project_ops(text, bigint, jsonb, jsonb) from public;
grant execute on function public.append_project_ops(text, bigint, jsonb, jsonb) to authenticated;

-- Optional safety: prevent callers from changing ownership through ordinary
-- SQL updates if future grants are added. The current grants already prevent it.
create or replace function public.prevent_owner_change()
returns trigger
language plpgsql
as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'owner_id is immutable' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_owner_change() from public;

 drop trigger if exists projects_owner_immutable on public.projects;
create trigger projects_owner_immutable
before update on public.projects
for each row execute function public.prevent_owner_change();

 drop trigger if exists project_ops_owner_immutable on public.project_ops;
create trigger project_ops_owner_immutable
before update on public.project_ops
for each row execute function public.prevent_owner_change();

 drop trigger if exists project_snapshots_owner_immutable on public.project_snapshots;
create trigger project_snapshots_owner_immutable
before update on public.project_snapshots
for each row execute function public.prevent_owner_change();
