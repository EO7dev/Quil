create table if not exists public.projects (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 200),
  schema_version integer not null check (schema_version >= 0),
  rev bigint not null default 0 check (rev >= 0),
  state jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.project_ops (
  project_id text not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  seq bigint not null check (seq >= 1),
  command_id text not null check (char_length(command_id) between 1 and 128),
  base_rev bigint not null check (base_rev >= 0),
  command jsonb not null,
  client_timestamp timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (project_id, seq),
  unique (project_id, command_id)
);

create table if not exists public.project_snapshots (
  project_id text not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  rev bigint not null check (rev >= 0),
  schema_version integer not null check (schema_version >= 0),
  state jsonb not null,
  checksum bigint not null check (checksum >= 0),
  created_at timestamptz not null default now(),
  primary key (project_id, rev)
);

create index if not exists projects_owner_updated_idx on public.projects (owner_id, updated_at desc);
create index if not exists project_ops_project_seq_idx on public.project_ops (project_id, seq);
create index if not exists project_snapshots_project_rev_idx on public.project_snapshots (project_id, rev desc);

alter table public.projects enable row level security;
alter table public.project_ops enable row level security;
alter table public.project_snapshots enable row level security;

create policy "owners can read projects"
  on public.projects for select
  using (owner_id = (select auth.uid()));

create policy "owners can create projects"
  on public.projects for insert
  with check (owner_id = (select auth.uid()));

create policy "owners can update projects"
  on public.projects for update
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "owners can delete projects"
  on public.projects for delete
  using (owner_id = (select auth.uid()));

create policy "owners can read project ops"
  on public.project_ops for select
  using (owner_id = (select auth.uid()));

create policy "owners can read project snapshots"
  on public.project_snapshots for select
  using (owner_id = (select auth.uid()));

revoke all on public.projects from anon;
revoke all on public.project_ops from anon;
revoke all on public.project_snapshots from anon;
revoke insert, update on public.projects from authenticated;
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
  v_owner_id uuid := (select auth.uid());
begin
  if v_owner_id is null then
    raise exception 'not authenticated' using errcode = 'P0001';
  end if;
  if char_length(p_project_id) not between 1 and 128 or char_length(p_name) > 200 then
    raise exception 'invalid project identity' using errcode = 'P0001';
  end if;
  if p_schema_version < 0 or octet_length(p_state::text) > 200000 then
    raise exception 'invalid project payload' using errcode = 'P0001';
  end if;
  insert into public.projects(id, owner_id, name, schema_version, state)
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
  v_owner_id uuid := (select auth.uid());
  v_project public.projects%rowtype;
  v_op jsonb;
  v_seq bigint;
  v_rev bigint;
  v_accepted text[] := array[]::text[];
  v_command_id text;
begin
  if v_owner_id is null then
    raise exception 'not authenticated' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) < 1 or jsonb_array_length(p_ops) > 100 then
    raise exception 'payload contains an invalid operation count' using errcode = 'P0001';
  end if;
  if octet_length(p_ops::text) + octet_length(p_snapshot::text) > 200000 then
    raise exception 'payload too large' using errcode = 'P0001';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id and owner_id = v_owner_id
  for update;

  if not found then
    raise exception 'project not found or forbidden' using errcode = 'P0001';
  end if;
  if v_project.rev <> p_expected_rev then
    raise exception 'stale base revision: expected %, actual %', p_expected_rev, v_project.rev using errcode = 'P0001';
  end if;

  v_seq := v_project.rev;
  v_rev := v_project.rev;
  for v_op in select value from jsonb_array_elements(p_ops) loop
    v_command_id := v_op->>'command_id';
    if v_command_id is null or char_length(v_command_id) not between 1 and 128 then
      raise exception 'invalid command id' using errcode = 'P0001';
    end if;
    -- Server-side validation of the operation envelope (client zod is not a
    -- security boundary): each op must carry a command object whose type and
    -- commandId agree with the envelope fields.
    if jsonb_typeof(v_op->'command') <> 'object' then
      raise exception 'invalid command payload' using errcode = 'P0001';
    end if;
    if v_op->'command'->>'type' is null
       or char_length(v_op->'command'->>'type') not between 1 and 64
       or v_op->'command'->>'commandId' is null
       or v_op->'command'->>'commandId' <> v_command_id then
      raise exception 'command envelope mismatch' using errcode = 'P0001';
    end if;
    if v_op->>'base_rev' is null or (v_op->>'base_rev')::text !~ '^\d+$' then
      raise exception 'invalid base revision' using errcode = 'P0001';
    end if;
    if v_op->>'client_timestamp' is not null
       and (v_op->>'client_timestamp')::timestamptz is null then
      raise exception 'invalid client timestamp' using errcode = 'P0001';
    end if;
    v_seq := v_seq + 1;
    v_rev := v_rev + 1;
    insert into public.project_ops(project_id, owner_id, seq, command_id, base_rev, command, client_timestamp)
    values (
      p_project_id,
      v_owner_id,
      v_seq,
      v_command_id,
      (v_op->>'base_rev')::bigint,
      v_op->'command',
      coalesce((v_op->>'client_timestamp')::timestamptz, now())
    )
    on conflict (project_id, command_id) do nothing;
    if found then
      v_accepted := array_append(v_accepted, v_command_id);
    else
      v_rev := v_rev - 1;
      v_seq := v_seq - 1;
    end if;
  end loop;

  update public.projects
  set state = p_snapshot, rev = v_rev, updated_at = now()
  where id = p_project_id and owner_id = v_owner_id;

  return jsonb_build_object(
    'project_id', p_project_id,
    'new_rev', v_rev,
    'accepted_command_ids', to_jsonb(v_accepted)
  );
end;
$$;

revoke all on function public.append_project_ops(text, bigint, jsonb, jsonb) from public;
grant execute on function public.append_project_ops(text, bigint, jsonb, jsonb) to authenticated;
