import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { designCommandSchema, type DesignCommand } from '../core/commands'
import type { ProjectState } from '../core'
import type { CommittedOp, ProjectSummary } from './repository'
import { serializeProjectState } from './indexeddb-repository'

const MAX_BATCH_OPS = 100
const MAX_PAYLOAD_BYTES = 200_000
const DEFAULT_TIMEOUT_MS = 10_000

const remoteProjectRowSchema = z
  .object({
    id: z.string().min(1).max(128),
    name: z.string().max(200),
    schema_version: z.number().int().nonnegative(),
    rev: z.number().int().nonnegative(),
    state: z.unknown(),
    updated_at: z.string(),
    created_at: z.string(),
  })
  .strict()

const remoteProjectSummarySchema = z
  .object({
    id: z.string().min(1).max(128),
    name: z.string().max(200),
    schema_version: z.number().int().nonnegative(),
    rev: z.number().int().nonnegative(),
    updated_at: z.string(),
  })
  .strict()

const rpcResultSchema = z
  .object({
    project_id: z.string().min(1),
    new_rev: z.number().int().nonnegative(),
    accepted_command_ids: z.array(z.string().min(1)).max(MAX_BATCH_OPS),
  })
  .strict()

export type SupabaseRemoteErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'TIMEOUT'
  | 'PAYLOAD_TOO_LARGE'
  | 'STALE_BASE'
  | 'SCHEMA_INCOMPATIBLE'
  | 'REMOTE_FAILURE'

export class SupabaseRemoteError extends Error {
  readonly code: SupabaseRemoteErrorCode
  readonly target: string

  constructor(code: SupabaseRemoteErrorCode, message: string, target: string) {
    super(message)
    this.name = 'SupabaseRemoteError'
    this.code = code
    this.target = target
  }
}

export interface SupabaseRemoteConfig {
  url: string
  anonKey: string
  /** Clerk session JWT for Supabase Third-Party Auth; omitted for Supabase Auth. */
  getToken?: () => Promise<string | null>
  timeoutMs?: number
}

export interface RemoteProject {
  id: string
  name: string
  schemaVersion: number
  rev: number
  state: unknown
  updatedAt: number
}

export interface RemoteAppendResult {
  projectId: string
  newRev: number
  acceptedCommandIds: string[]
}

export interface SupabaseRemoteGateway {
  readImage?(owner:string,project:string,digest:string):Promise<string|null>
  storeImage?(owner:string,project:string,digest:string,content:string):Promise<void>
  isConfigured(): boolean
  hasSession(): Promise<boolean>
  create(projectId: string, state: ProjectState): Promise<void>
  load(projectId: string): Promise<RemoteProject | null>
  listProjects(): Promise<ProjectSummary[]>
  appendOps(
    projectId: string,
    expectedRev: number,
    ops: CommittedOp[],
    state: ProjectState,
  ): Promise<RemoteAppendResult>
  delete(projectId: string): Promise<void>
}

function requiredConfig(): SupabaseRemoteConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !anonKey) return null
  return { url, anonKey }
}

function byteLength(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength
}

function toProjectSummary(row: z.infer<typeof remoteProjectSummarySchema>): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    schemaVersion: row.schema_version,
    updatedAt: Date.parse(row.updated_at),
  }
}

function toRemoteProject(row: z.infer<typeof remoteProjectRowSchema>): RemoteProject {
  const updatedAt = Date.parse(row.updated_at)
  if (!Number.isFinite(updatedAt)) {
    throw new SupabaseRemoteError('REMOTE_FAILURE', 'Remote project has an invalid timestamp', row.id)
  }
  return {
    id: row.id,
    name: row.name,
    schemaVersion: row.schema_version,
    rev: row.rev,
    state: row.state,
    updatedAt,
  }
}

export class SupabaseRemote implements SupabaseRemoteGateway {
  private readonly client: SupabaseClient
  private readonly timeoutMs: number
  private readonly getToken: (() => Promise<string | null>) | undefined

  constructor(client: SupabaseClient, timeoutMs = DEFAULT_TIMEOUT_MS, getToken?: () => Promise<string | null>) {
    this.client = client
    this.timeoutMs = timeoutMs
    this.getToken = getToken
  }

  isConfigured(): boolean {
    return true
  }

  async hasSession(): Promise<boolean> {
    if (this.getToken) {
      try {
        return Boolean(await this.withTimeout(() => this.getToken!(), 'auth'))
      } catch (error) {
        if (error instanceof SupabaseRemoteError) throw error
        throw new SupabaseRemoteError('UNAUTHENTICATED', 'A signed-in Clerk session is required for cloud persistence', 'auth')
      }
    }
    const { data, error } = await this.withTimeout(() => this.client.auth.getSession(), 'auth')
    if (error) throw this.mapError(error.message, 'auth')
    return Boolean(data.session?.user.id)
  }

  async create(projectId: string, state: ProjectState): Promise<void> {
    const snapshot = serializeProjectState(state)
    if (byteLength(snapshot) > MAX_PAYLOAD_BYTES) {
      throw new SupabaseRemoteError('PAYLOAD_TOO_LARGE', 'Project snapshot exceeds the 200 KB limit', projectId)
    }
    const { error } = await this.withTimeout(
      (signal) => this.client.rpc('create_project', {
        p_project_id: projectId,
        p_name: state.name,
        p_schema_version: state.schemaVersion,
        p_state: snapshot,
      }).abortSignal(signal),
      `create:${projectId}`,
    )
    if (error) throw this.mapError(error.message, projectId)
  }

  async load(projectId: string): Promise<RemoteProject | null> {
    const { data, error } = await this.withTimeout<{ data: unknown; error: { message: string } | null }>(
      (signal) => this.client.from('projects').select('id,name,schema_version,rev,state,updated_at,created_at').eq('id', projectId).abortSignal(signal).maybeSingle(),
      `load:${projectId}`,
    )
    if (error) throw this.mapError(error.message, projectId)
    if (data === null) return null
    try {
      return toRemoteProject(remoteProjectRowSchema.parse(data))
    } catch (error) {
      if (error instanceof SupabaseRemoteError) throw error
      throw new SupabaseRemoteError('SCHEMA_INCOMPATIBLE', 'Remote project shape is invalid', projectId)
    }
  }

  async listProjects(): Promise<ProjectSummary[]> {
    const { data, error } = await this.withTimeout(
      (signal) => this.client.from('projects').select('id,name,schema_version,rev,updated_at').order('updated_at', { ascending: false }).abortSignal(signal),
      'projects',
    )
    if (error) throw this.mapError(error.message, 'projects')
    try {
      return z.array(remoteProjectSummarySchema).max(1000).parse(data ?? []).map(toProjectSummary)
    } catch {
      throw new SupabaseRemoteError('SCHEMA_INCOMPATIBLE', 'Remote project list shape is invalid', 'projects')
    }
  }

  async appendOps(projectId: string, expectedRev: number, ops: CommittedOp[], state: ProjectState): Promise<RemoteAppendResult> {
    if (ops.length === 0) {
      return { projectId, newRev: expectedRev, acceptedCommandIds: [] }
    }
    if (ops.length > MAX_BATCH_OPS) {
      throw new SupabaseRemoteError('PAYLOAD_TOO_LARGE', `A sync batch may contain at most ${MAX_BATCH_OPS} operations`, projectId)
    }

    const validatedOps = ops.map((op) => ({
      command_id: op.commandId,
      base_rev: op.baseRev,
      command: designCommandSchema.parse(op.command),
      client_timestamp: new Date(op.timestamp).toISOString(),
    }))
    const snapshot = serializeProjectState(state)
    const payload = { project_id: projectId, expected_rev: expectedRev, ops: validatedOps, snapshot }
    if (byteLength(payload) > MAX_PAYLOAD_BYTES) {
      throw new SupabaseRemoteError('PAYLOAD_TOO_LARGE', 'Sync payload exceeds the 200 KB limit', projectId)
    }

    const { data, error } = await this.withTimeout(
      (signal) => this.client.rpc('append_project_ops', {
        p_project_id: projectId,
        p_expected_rev: expectedRev,
        p_ops: validatedOps,
        p_snapshot: snapshot,
      }).abortSignal(signal),
      `append:${projectId}`,
    )
    if (error) throw this.mapError(error.message, projectId)
    try {
      const result = rpcResultSchema.parse(data)
      return {
        projectId: result.project_id,
        newRev: result.new_rev,
        acceptedCommandIds: result.accepted_command_ids,
      }
    } catch {
      throw new SupabaseRemoteError('SCHEMA_INCOMPATIBLE', 'Remote append response shape is invalid', projectId)
    }
  }

  async delete(projectId: string): Promise<void> {
    const { error } = await this.withTimeout(
      (signal) => this.client.from('projects').delete().eq('id', projectId).abortSignal(signal),
      `delete:${projectId}`,
    )
    if (error) throw this.mapError(error.message, projectId)
  }

  async readImage(owner:string,project:string,digest:string){
    const {data,error}=await this.withTimeout(signal=>this.client.from('project_images')
      .select('content').eq('owner_id',owner).eq('project_id',project).eq('digest',digest)
      .abortSignal(signal).maybeSingle(),project)
    if(error)throw new SupabaseRemoteError('REMOTE_FAILURE','Image unavailable.',project)
    return data===null?null:z.string().min(60).max(5592408).parse(data.content)
  }

  async storeImage(owner:string,project:string,digest:string,content:string){
    const {error}=await this.withTimeout(signal=>this.client.from('project_images')
      .upsert({owner_id:owner,project_id:project,digest,content},{ignoreDuplicates:true})
      .abortSignal(signal),project)
    if(error)throw new SupabaseRemoteError('REMOTE_FAILURE','Image upload failed. Check project sync.',project)
  }

  private async withTimeout<T>(operation: (signal: AbortSignal) => PromiseLike<T>, target: string): Promise<T> {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new SupabaseRemoteError('TIMEOUT', 'Supabase request timed out', target))
        // Settle the public timeout first; abort handlers may synchronously
        // reject the underlying transport with a generic AbortError.
        controller.abort()
      }, this.timeoutMs)
    })
    try {
      return await Promise.race([operation(controller.signal), timeout])
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  private mapError(message: string, target: string): SupabaseRemoteError {
    const lower = message.toLowerCase()
    if (lower.includes('jwt') || lower.includes('auth') || lower.includes('not authenticated')) {
      return new SupabaseRemoteError('UNAUTHENTICATED', 'A signed-in session is required for cloud persistence', target)
    }
    if (lower.includes('permission') || lower.includes('row-level security') || lower.includes('forbidden')) {
      return new SupabaseRemoteError('FORBIDDEN', 'The signed-in user cannot access this project', target)
    }
    if (lower.includes('stale') || lower.includes('revision') || lower.includes('conflict')) {
      return new SupabaseRemoteError('STALE_BASE', 'The remote project changed before this batch was uploaded', target)
    }
    if (lower.includes('schema') || lower.includes('payload')) {
      return new SupabaseRemoteError('SCHEMA_INCOMPATIBLE', message.slice(0, 200), target)
    }
    return new SupabaseRemoteError('REMOTE_FAILURE', message.slice(0, 200), target)
  }
}

export function createSupabaseRemote(config: SupabaseRemoteConfig | null = requiredConfig()): SupabaseRemoteGateway | null {
  if (!config?.url || !config.anonKey) return null
  const client = createClient(
    config.url,
    config.anonKey,
    config.getToken ? { accessToken: config.getToken } : undefined,
  )
  return new SupabaseRemote(client, config.timeoutMs, config.getToken)
}

export { requiredConfig }
export type { DesignCommand }
