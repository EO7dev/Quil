import { describe, expect, it } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'

// Static security review of the Supabase migration. A real RLS/RPC test runs
// against a disposable Supabase stack (see the feature plan); this test keeps
// the committed SQL honest between those runs: every table RLS-guarded by
// owner, anon locked out, RPCs authenticated-only, and the append RPC
// enforcing ownership, compare-and-swap and bounded payloads.
const sql = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/migrations/20261209140000_persistent_memory.sql'),
  'utf8',
)
const clerkSql = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/migrations/20261211070000_clerk_persistence.sql'),
  'utf8',
)

describe('Supabase migration: RLS and ownership', () => {
  it('enables row level security on every table', () => {
    for (const table of ['projects', 'project_ops', 'project_snapshots']) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${table} enable row level security`))
    }
  })

  it('upgrades UUID owners to text JWT subjects while preserving existing rows', () => {
    expect(clerkSql).toContain('alter table public.projects alter column owner_id type text using owner_id::text')
    expect(clerkSql).toContain('alter table public.project_ops alter column owner_id type text using owner_id::text')
    expect(clerkSql).toContain('alter table public.project_snapshots alter column owner_id type text using owner_id::text')
    expect(clerkSql).toContain("owner_id = (select auth.jwt() ->> 'sub')")
    expect(clerkSql).toContain("v_owner_id text := (select auth.jwt() ->> 'sub')")
    expect(clerkSql).toContain("v_op->'command'->>'commandId' <> v_op->>'command_id'")
    expect(clerkSql).toContain("jsonb_typeof(v_op->'command') is distinct from 'object'")
  })

  it('scopes every policy to the authenticated owner (auth.uid())', () => {
    const policies = sql.match(/create policy "[^"]+"[\s\S]*?;/g) ?? []
    expect(policies.length).toBeGreaterThanOrEqual(6)
    for (const policy of policies) {
      expect(policy).toContain('auth.uid()')
    }
  })

  it('revokes anon access to tables and RPCs', () => {
    expect(sql).toMatch(/revoke all on public\.projects from anon/)
    expect(sql).toMatch(/revoke all on public\.project_ops from anon/)
    expect(sql).toMatch(/revoke all on public\.project_snapshots from anon/)
    expect(sql).toMatch(/revoke all on function public\.create_project[^;]* from public/)
    expect(sql).toMatch(/revoke all on function public\.append_project_ops[^;]* from public/)
  })

  it('grants RPC execute only to authenticated, never to anon', () => {
    expect(sql).toMatch(/grant execute on function public\.create_project[^;]* to authenticated/)
    expect(sql).toMatch(/grant execute on function public\.append_project_ops[^;]* to authenticated/)
    expect(sql).not.toMatch(/grant execute[^;]* to anon/)
  })

  it('RPCs reject unauthenticated callers (auth.uid() null check)', () => {
    const createFn = sql.match(/create or replace function public\.create_project[\s\S]*?\$\$;/)?.[0] ?? ''
    const appendFn = sql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(createFn).toContain('security definer')
    expect(createFn).toContain('if v_owner_id is null')
    expect(appendFn).toContain('security definer')
    expect(appendFn).toContain('if v_owner_id is null')
  })

  it('append RPC enforces ownership and compare-and-swap on the revision', () => {
    const appendFn = sql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    // Ownership: the project row is selected with owner_id = auth.uid().
    expect(appendFn).toMatch(/owner_id = v_owner_id/)
    // CAS: a stale expected revision is rejected before any write.
    expect(appendFn).toMatch(/v_project\.rev <> p_expected_rev/)
    expect(appendFn).toMatch(/for update/)
  })

  it('append RPC bounds payload size and operation count server-side', () => {
    const appendFn = sql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(appendFn).toMatch(/jsonb_array_length\(p_ops\) > 100/)
    expect(appendFn).toMatch(/200000/)
  })

  it('append RPC validates the operation envelope server-side', () => {
    const appendFn = sql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(appendFn).toMatch(/jsonb_typeof\(v_op->'command'\) <> 'object'/)
    expect(appendFn).toMatch(/commandId' <> v_command_id/)
  })

  it('never mentions a service-role key', () => {
    expect(sql.toLowerCase()).not.toContain('service_role')
    expect(sql.toLowerCase()).not.toContain('service-role')
  })
})
