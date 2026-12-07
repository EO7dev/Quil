// Type declarations for the anti-slop scan API of scripts/token-lint.mjs
// (the CLI itself is plain JavaScript; only the exported scan functions are
// consumed from TypeScript tests).
export interface AntiSlopFinding {
  cls: string
  file: string
  line: number
  snippet: string
}

export interface AntiSlopClass {
  cls: string
  test: (line: string) => boolean
}

export declare const ANTI_SLOP_CLASSES: AntiSlopClass[]
export declare function scanAntiSlop(content: string, relPath?: string): AntiSlopFinding[]

export interface DeferralEntry {
  file: string
  cls: string
  phase: string
  reason: string
}

export interface DeferredFinding extends AntiSlopFinding {
  deferredTo: string
  reason: string
}

export declare const DEFERRED: DeferralEntry[]
export declare function splitDeferred(findings: AntiSlopFinding[]): {
  fatal: AntiSlopFinding[]
  deferred: DeferredFinding[]
}

export declare const SCAN_ROOTS: string[]
export declare const HEX_EXEMPT: Set<string>
