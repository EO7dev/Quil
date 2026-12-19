-- Run against the migrated local Supabase stack with `supabase test db`.
-- Exercises the final Clerk/Supabase Auth migration as database roles rather
-- than treating static SQL-string assertions as an authorization test.
begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated;
-- Only grant the test helpers, including pgTAP's internal dependencies.
-- Other extensions have protected functions owned by Supabase. All grants
-- are rolled back with the test transaction.
do $test_grants$
declare
  helper regprocedure;
begin
  for helper in
    select p.oid::regprocedure
    from pg_catalog.pg_proc p
    join pg_catalog.pg_depend d on d.classid = 'pg_proc'::regclass and d.objid = p.oid
    join pg_catalog.pg_extension e on d.refclassid = 'pg_extension'::regclass and d.refobjid = e.oid
    where d.deptype = 'e' and e.extname = 'pgtap'
      and p.pronamespace = 'extensions'::regnamespace and p.prokind = 'f'
  loop
    execute format('grant execute on function %s to anon, authenticated', helper);
  end loop;
end;
$test_grants$;
select extensions.plan(35);

-- Anonymous sessions cannot read any cloud table and cannot call either RPC.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select extensions.ok(not has_table_privilege('anon', 'public.projects', 'select'), 'anon has no projects SELECT grant');
select extensions.ok(not has_table_privilege('anon', 'public.project_ops', 'select'), 'anon has no project_ops SELECT grant');
select extensions.ok(not has_table_privilege('anon', 'public.project_snapshots', 'select'), 'anon has no project_snapshots SELECT grant');
select extensions.throws_ok('select * from public.create_project(''anon-project'', ''No'', 1, ''{}''::jsonb)', '42501', null, 'anon cannot execute create_project');
select extensions.throws_ok('select * from public.append_project_ops(''anon-project'', 0, ''[]''::jsonb, ''{}''::jsonb)', '42501', null, 'anon cannot execute append_project_ops');
reset role;

-- Authenticated database role without a verified subject must also be rejected.
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated"}';
select extensions.throws_ok('select public.create_project(''no-subject'', ''No'', 1, ''{}''::jsonb)', 'P0001', null, 'create_project rejects authenticated requests without sub');
select extensions.throws_ok('select public.append_project_ops(''no-subject'', 0, ''[]''::jsonb, ''{}''::jsonb)', 'P0001', null, 'append_project_ops rejects authenticated requests without sub');
reset role;

-- Seed data only through the public RPCs as user A. The database must derive
-- owner_id from the JWT, not any client-provided field or snapshot content.
set local role authenticated;
set local request.jwt.claims = '{"sub":"user-a","role":"authenticated"}';
select public.create_project('rls-project-a', 'Owner A project', 4, '{"owner_id":"user-b"}'::jsonb);
insert into public.project_images(owner_id,project_id,digest,content)
select 'user-a','rls-project-a',encode(sha256(decode(bytes,'base64')),'hex'),bytes
from (values ('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=')) as png(bytes);
select extensions.is((select count(*) from public.project_images where project_id='rls-project-a'),1::bigint,'owner sees uploaded image');
select extensions.throws_ok('delete from public.project_images','42501',null,'a shared image cannot be removed directly');
select extensions.throws_ok('update public.project_images set content=content','42501',null,'images are immutable');

select public.append_project_ops(
  'rls-project-a', 0,
  '[{"command_id":"op-a-1","base_rev":0,"command":{"type":"set_brief","commandId":"op-a-1","baseRev":0,"brief":"owner A"}}]'::jsonb,
  '{"brief":"owner A"}'::jsonb
);
reset role;
insert into public.project_snapshots (project_id, owner_id, rev, schema_version, state, checksum)
values ('rls-project-a', 'user-a', 1, 4, '{"brief":"owner A"}'::jsonb, 0);

-- User A sees their rows in each table, and the stored owner came from JWT sub.
set local role authenticated;
set local request.jwt.claims = '{"sub":"user-a","role":"authenticated"}';
select extensions.is((select count(*) from public.projects where id = 'rls-project-a'), 1::bigint, 'owner sees own project');
select extensions.is((select count(*) from public.project_ops where project_id = 'rls-project-a'), 1::bigint, 'owner sees own operations');
select extensions.is((select count(*) from public.project_snapshots where project_id = 'rls-project-a'), 1::bigint, 'owner sees own snapshots');
select extensions.is((select owner_id from public.projects where id = 'rls-project-a'), 'user-a', 'create_project ignores client owner_id and uses JWT sub');
reset role;

-- User B cannot see or append to A's project, but a new project they create is
-- owned by B. This checks all table policies and both write RPCs across users.
set local role authenticated;
set local request.jwt.claims = '{"sub":"user-b","role":"authenticated"}';
select extensions.is((select count(*) from public.project_images where project_id='rls-project-a'),0::bigint,'another owner cannot read image bytes');

select extensions.is((select count(*) from public.projects where id = 'rls-project-a'), 0::bigint, 'cross-user project read is hidden');
select extensions.is((select count(*) from public.project_ops where project_id = 'rls-project-a'), 0::bigint, 'cross-user operation read is hidden');
select extensions.is((select count(*) from public.project_snapshots where project_id = 'rls-project-a'), 0::bigint, 'cross-user snapshot read is hidden');
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 1, '[{"command_id":"op-b","base_rev":1,"command":{"type":"set_brief","commandId":"op-b","baseRev":1,"brief":"attack"}}]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, 'cross-user append is rejected'
);
select public.create_project('rls-project-b', 'Owner B project', 4, '{}'::jsonb);
select extensions.is((select owner_id from public.projects where id = 'rls-project-b'), 'user-b', 'create_project derives user B ownership from JWT');
reset role;

-- Server checks revision consistency and rejects unsupported operation shapes.
set local role authenticated;
set local request.jwt.claims = '{"sub":"user-a","role":"authenticated"}';
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 0, '[{"command_id":"stale","base_rev":1,"command":{"type":"set_brief","commandId":"stale","baseRev":1,"brief":"stale"}}]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, 'stale expected revision is rejected'
);
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 1, '[{"command_id":"unknown","base_rev":1,"command":{"type":"unknown","commandId":"unknown","baseRev":1}}]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, 'unsupported command types are rejected by the RPC'
);
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 1, '[{"command_id":"revision-mismatch","base_rev":1,"command":{"type":"set_brief","commandId":"revision-mismatch","baseRev":2,"brief":"inconsistent"}}]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, 'inconsistent operation and command revisions are rejected'
);
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 1, '[{"command_id":"forged-owner","base_rev":1,"owner_id":"user-b","command":{"type":"set_brief","commandId":"forged-owner","baseRev":1,"brief":"forged"}}]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, 'operation envelopes cannot supply or override owner_id'
);
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 1, (select jsonb_agg(jsonb_build_object('command_id', 'batch-' || n, 'base_rev', 1, 'command', jsonb_build_object('type', 'set_brief', 'commandId', 'batch-' || n, 'baseRev', 1, 'brief', 'x'))) from generate_series(1, 101) n), '{}'::jsonb)$$,
  'P0001', null, 'the RPC rejects more than 100 operations'
);
select extensions.throws_ok(
  $$select public.append_project_ops('rls-project-a', 1, '[{"command_id":"large","base_rev":1,"command":{"type":"set_brief","commandId":"large","baseRev":1,"brief":"x"}}]'::jsonb, jsonb_build_object('large', repeat('x', 200001)))$$,
  'P0001', null, 'the RPC rejects payloads above 200 KB'
);

-- A valid earlier operation in the same request must roll back when a later
-- operation is malformed: the RPC is one atomic transaction.
select public.create_project('atomic-project', 'Atomic test', 4, '{}'::jsonb);
select extensions.throws_ok(
  $$select public.append_project_ops('atomic-project', 0, '[{"command_id":"valid-first","base_rev":0,"command":{"type":"set_brief","commandId":"valid-first","baseRev":0,"brief":"first"}},{"command_id":"invalid-second","base_rev":0,"command":{"type":"not_a_command","commandId":"invalid-second","baseRev":0}}]'::jsonb, '{}'::jsonb)$$,
  'P0001', null, 'a malformed operation rejects the complete batch'
);
select extensions.is((select count(*) from public.project_ops where project_id = 'atomic-project'), 0::bigint, 'failed batch inserts no partial operations');
select extensions.is((select rev from public.projects where id = 'atomic-project'), 0::bigint, 'failed batch leaves project revision unchanged');
reset role;

-- The project DELETE grant is still constrained by the owner RLS policy; its
-- foreign-key cascades remove the corresponding operations and snapshots.
set local role authenticated;
set local request.jwt.claims = '{"sub":"user-b","role":"authenticated"}';
with deleted as (delete from public.projects where id = 'rls-project-a' returning id)
select extensions.is((select count(*) from deleted),
  0::bigint, 'cross-user project delete affects no rows'
);
reset role;
select extensions.is((select count(*) from public.projects where id = 'rls-project-a'), 1::bigint, 'cross-user delete leaves project intact');

set local role authenticated;
set local request.jwt.claims = '{"sub":"user-a","role":"authenticated"}';
with deleted as (delete from public.projects where id = 'rls-project-a' returning id)
select extensions.is((select count(*) from deleted),
  1::bigint, 'owner can delete their project'
);
reset role;
select extensions.is((select count(*) from public.project_ops where project_id = 'rls-project-a'), 0::bigint, 'owner delete cascades to operations');
select extensions.is((select count(*) from public.project_snapshots where project_id = 'rls-project-a'), 0::bigint, 'owner delete cascades to snapshots');

select extensions.is((select count(*) from public.project_images where project_id='rls-project-a'),0::bigint,'project deletion cleans up images');
select * from extensions.finish();
rollback;
