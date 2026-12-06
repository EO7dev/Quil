// Type declarations for scripts/contrast-check.mjs (consumed by TypeScript tests).
export declare function loadTokenColours(path?: string): Record<string, string>
export declare function ratio(fg: string, bg: string): number

export declare const ALLOWED_TEXT_PAIRS: Array<[string, string]>
export declare const ALLOWED_MARK_PAIRS: Array<[string, string]>

export interface ContrastFailure {
  fg: string
  bg: string
  ratio: number
  gate: number
}

export declare function checkPairs(
  pairs: Array<[string, string]>,
  gate: number,
  colours?: Record<string, string>
): ContrastFailure[]
