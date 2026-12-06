// Phase 2 — negative type test for the Icon wrapper (gate: "Typecheck proves
// unknown icon names are rejected"). `npm run typecheck` FAILS if the
// @ts-expect-error below stops suppressing (i.e. if Icon ever accepted an
// unapproved name). The banned-glyph assertion runs at runtime in
// primitives-state-matrix.test.tsx. Not executed at runtime.
import { Icon } from '../src/ui/Icon'

// unknown semantic name → TS2322 (suppressed here so the repo typechecks)
export const bad = <Icon name="wand" />
