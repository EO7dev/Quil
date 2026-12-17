begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(16);
select extensions.ok(not has_table_privilege('anon','quil_waitlist.subscribers','select'), 'anonymous cannot read subscribers');
select extensions.ok(not has_table_privilege('authenticated','quil_waitlist.subscribers','update'), 'editor cannot change subscribers');
select extensions.ok(not has_function_privilege('anon','public.waitlist_join(text,text,text)','execute'), 'anonymous cannot bypass server');
select extensions.ok(not has_function_privilege('authenticated','public.waitlist_action(uuid,text)','execute'), 'editor cannot forge confirmation');
select extensions.ok(has_function_privilege('service_role','public.waitlist_claim()','execute'), 'worker can lease');
select extensions.is(public.waitlist_join('a@example.test',repeat('a',64),repeat('1',64)),'accepted','initial enrollment');
select extensions.is(public.waitlist_join('a@example.test',repeat('a',64),repeat('1',64)),'accepted','duplicate indistinguishable');
select extensions.is((select count(*) from quil_waitlist.subscribers),1::bigint,'one subscriber');
create temporary table job as select (public.waitlist_claim()->>'id')::uuid as id;
select extensions.ok((select id is not null from job),'queued for delivery');
select extensions.ok(public.waitlist_claim() is null,'only one worker leases the job');
select extensions.ok(public.waitlist_sent((select id from job)), 'mark delivered');
select extensions.ok(public.waitlist_action((select id from job),'confirm'),'confirm');
select extensions.ok(not public.waitlist_action((select id from job),'confirm'),'cannot reuse confirmation');
select extensions.ok(public.waitlist_action((select id from job),'unsubscribe'),'unsubscribe after confirmation');
do $$ begin perform public.waitlist_join('a@example.test',repeat('a',64),repeat('1',64)); end $$;
select extensions.ok((select email is null and removed_at is not null from quil_waitlist.subscribers),'suppression survives repeat signup without retaining email');
do $$ begin
  for n in 1..10 loop perform public.waitlist_join('b@example.test',repeat('b',64),repeat('2',64)); end loop;
  update quil_waitlist.subscribers set requested_at = now() - interval '2 days' where email='b@example.test';
end $$;
select extensions.ok(not public.waitlist_action((select id from quil_waitlist.subscribers where email='b@example.test'),'confirm')
  and public.waitlist_join('b@example.test',repeat('b',64),repeat('2',64))='limited','expired confirmation and IP limit');
select * from extensions.finish();
rollback;
