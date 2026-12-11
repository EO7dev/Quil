// src/types/env.d.ts
declare interface ImportMetaEnv {
  DEV?: boolean
  PROD?: boolean
  VITE_TEST_FAKE_AUTH?: string
  VITE_CLERK_PUBLISHABLE_KEY?: string
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
  VITE_SUPABASE_ANON_KEY?: string
}

declare interface ImportMeta {
  env: ImportMetaEnv
}
