-- The browser never accesses the queue or subscriber rows. Only the server
-- may call the four narrowly scoped RPCs via PostgREST.
create schema quil_waitlist;
revoke all on schema quil_waitlist from public, anon, authenticated, service_role;

create table quil_waitlist.subscribers (
  id uuid primary key default gen_random_uuid(),
  address_key text not null unique,
  email text unique,
  consent_version text not null default 'v1',
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  removed_at timestamptz,
  sent_at timestamptz,
  attempts int not null default 0,
  next_attempt timestamptz not null default now(),
  check ((email is null) = (removed_at is not null))
);
create table quil_waitlist.limits (
  bucket text primary key,
  start_at timestamptz not null default now(),
  hits int not null
);
alter table quil_waitlist.subscribers enable row level security;
alter table quil_waitlist.limits enable row level security;
revoke all on all tables in schema quil_waitlist from public, anon, authenticated, service_role;
create index waitlist_due on quil_waitlist.subscribers(next_attempt)
  where removed_at is null and confirmed_at is null and sent_at is null;

create function public.waitlist_join(p_email text, p_address text, p_client text)
returns text language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if p_email is null or length(p_email) > 254 or p_email <> lower(trim(p_email))
    or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    or p_address !~ '^[a-f0-9]{64}$' or p_client !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid waitlist data';
  end if;
  -- One atomic upsert per client, shared across serverless instances.
  insert into quil_waitlist.limits as l(bucket,hits) values (p_client,1)
  on conflict(bucket) do update set
    hits = case when l.start_at <= now()-interval '1 hour' then 1 else l.hits+1 end,
    start_at = case when l.start_at <= now()-interval '1 hour' then now() else l.start_at end
  returning hits into n;
  if n > 10 then return 'limited'; end if;
  -- A distributed attack must also respect the global hourly budget.
  insert into quil_waitlist.limits as l(bucket,hits) values ('global',1)
  on conflict(bucket) do update set
    hits = case when l.start_at <= now()-interval '1 hour' then 1 else l.hits+1 end,
    start_at = case when l.start_at <= now()-interval '1 hour' then now() else l.start_at end
  returning hits into n;
  if n > 200 then return 'limited'; end if;
  insert into quil_waitlist.subscribers(address_key,email) values (p_address,p_email)
  on conflict(address_key) do nothing;
  return 'accepted';
end $$;

create function public.waitlist_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare job jsonb;
begin
  delete from quil_waitlist.limits where start_at <= now()-interval '1 hour';
  delete from quil_waitlist.subscribers
    where removed_at <= now()-interval '180 days'
      or (removed_at is null and confirmed_at is null and requested_at <= now()-interval '24 hours')
      or (removed_at is null and confirmed_at <= now()-interval '180 days');
  update quil_waitlist.subscribers as s set attempts = attempts+1,
    next_attempt = now() + interval '5 minutes' * (attempts+1)
  where s.id = (select id from quil_waitlist.subscribers
    where confirmed_at is null and removed_at is null and sent_at is null
      and attempts < 5 and next_attempt <= now() and requested_at > now()-interval '24 hours'
    order by next_attempt limit 1 for update skip locked)
  returning jsonb_build_object('id',s.id,'email',s.email) into job;
  return job;
end $$;

create function public.waitlist_sent(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update quil_waitlist.subscribers set sent_at = now() where id=p_id and sent_at is null;
  return found;
end $$;

create function public.waitlist_action(p_id uuid,p_action text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_action='confirm' then
    update quil_waitlist.subscribers set confirmed_at=now()
      where id=p_id and removed_at is null and confirmed_at is null
        and requested_at > now()-interval '24 hours';
  elsif p_action='unsubscribe' then
    update quil_waitlist.subscribers set removed_at=coalesce(removed_at,now()), email=null
      where id=p_id;
  else return false;
  end if;
  return found;
end $$;

revoke execute on function public.waitlist_join(text,text,text), public.waitlist_claim(),
  public.waitlist_sent(uuid), public.waitlist_action(uuid,text) from public, anon, authenticated;
grant execute on function public.waitlist_join(text,text,text), public.waitlist_claim(),
  public.waitlist_sent(uuid), public.waitlist_action(uuid,text) to service_role;
