import { describe, expect, it } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'

const baseSql = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/migrations/20261209140000_persistent_memory.sql'),
  'utf8',
)
const finalSql = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/migrations/20261211070000_clerk_persistence.sql'),
  'utf8',
)
const databaseTests = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/tests/database/persistent_memory_rls.sql'),
  'utf8',
)

describe('Supabase migrations: RLS and ownership', () => {
  it('enables row level security on every cloud table in the final schema', () => {
    for (const table of ['projects', 'project_ops', 'project_snapshots']) {
      expect(finalSql).toMatch(new RegExp(`alter table public\\.${table} enable row level security`))
    }
  })

  it('upgrades UUID owners to text JWT subjects while preserving existing rows', () => {
    expect(finalSql).toContain('alter table public.projects alter column owner_id type text using owner_id::text')
    expect(finalSql).toContain('alter table public.project_ops alter column owner_id type text using owner_id::text')
    expect(finalSql).toContain('alter table public.project_snapshots alter column owner_id type text using owner_id::text')
    expect(finalSql).toContain("owner_id = (select auth.jwt() ->> 'sub')")
    expect(finalSql).toContain("v_owner_id text := (select auth.jwt() ->> 'sub')")
  })

  it('scopes every final RLS policy to the verified JWT subject', () => {
    const policies = finalSql.match(/create policy "[^"]+"[\s\S]*?;/g) ?? []
    expect(policies.length).toBeGreaterThanOrEqual(4)
    for (const policy of policies) {
      expect(policy).toContain("auth.jwt() ->> 'sub'")
      expect(policy).not.toContain('auth.uid()')
    }
    for (const table of ['projects', 'project_ops', 'project_snapshots']) {
      expect(policies.some((policy) => policy.includes(`on public.${table}`))).toBe(true)
    }
  })

  it('revokes anonymous table and default function access, granting RPCs only to authenticated', () => {
    for (const table of ['projects', 'project_ops', 'project_snapshots']) {
      expect(finalSql).toMatch(new RegExp(`revoke all on public\\.${table} from anon, authenticated`))
    }
    expect(finalSql).toMatch(/revoke all on function public\.create_project[^;]* from public/)
    expect(finalSql).toMatch(/revoke all on function public\.append_project_ops[^;]* from public/)
    expect(finalSql).toMatch(/grant execute on function public\.create_project[^;]* to authenticated/)
    expect(finalSql).toMatch(/grant execute on function public\.append_project_ops[^;]* to authenticated/)
    expect(finalSql).not.toMatch(/grant execute[^;]* to anon/)
  })

  it('RPCs derive ownership from JWT sub and reject unauthenticated callers', () => {
    const createFn = finalSql.match(/create or replace function public\.create_project[\s\S]*?\$\$;/)?.[0] ?? ''
    const appendFn = finalSql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(createFn).toContain('security definer')
    expect(createFn).toContain("v_owner_id text := (select auth.jwt() ->> 'sub')")
    expect(createFn).toContain('if v_owner_id is null')
    expect(appendFn).toContain('security definer')
    expect(appendFn).toContain("v_owner_id text := (select auth.jwt() ->> 'sub')")
    expect(appendFn).toContain('if v_owner_id is null')
  })

  it('append RPC enforces owner-scoped compare-and-swap and locks the project row', () => {
    const appendFn = finalSql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(appendFn).toMatch(/owner_id = v_owner_id/)
    expect(appendFn).toMatch(/v_project\.rev <> p_expected_rev/)
    expect(appendFn).toMatch(/for update/)
  })

  it('append RPC validates limits, operation envelope, supported commands, and revision consistency server-side', () => {
    const appendFn = finalSql.match(/create or replace function public\.append_project_ops[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(appendFn).toMatch(/jsonb_array_length\(p_ops\) > 100/)
    expect(appendFn).toMatch(/200000/)
    expect(appendFn).toContain('jsonb_object_keys(v_op)')
    expect(appendFn).toContain('unsupported operation command type')
    expect(appendFn).toContain('operation and command revisions do not match')
    expect(appendFn).toContain("v_op->'command'->>'commandId' <> v_op->>'command_id'")
  })

  it('commits executable database tests for anon, owner, cross-user, RPC, and atomic rejection cases', () => {
    expect(databaseTests).toContain('set local role anon')
    expect(databaseTests).toContain('"sub":"user-a"')
    expect(databaseTests).toContain('"sub":"user-b"')
    expect(databaseTests).toContain('cross-user project read is hidden')
    expect(databaseTests).toContain('cross-user operation read is hidden')
    expect(databaseTests).toContain('cross-user snapshot read is hidden')
    expect(databaseTests).toContain('cross-user append is rejected')
    expect(databaseTests).toContain('failed batch inserts no partial operations')
    expect(databaseTests).toContain('failed batch leaves project revision unchanged')
  })

  it('never puts a service-role key in migration SQL', () => {
    expect(`${baseSql}\n${finalSql}`.toLowerCase()).not.toContain('service_role')
    expect(`${baseSql}\n${finalSql}`.toLowerCase()).not.toContain('service-role')
  })
})
