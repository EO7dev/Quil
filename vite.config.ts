import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [react(), tsconfigPaths(), {
    name: 'quil-release-identity',
    transformIndexHtml() {
      const auth = process.env.VITE_CLERK_PUBLISHABLE_KEY ? 'clerk'
        : process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY ? 'supabase' : 'unconfigured'
      const content = [process.env.VERCEL_GIT_COMMIT_SHA, process.env.VERCEL_DEPLOYMENT_ID,
        process.env.VITE_TEST_FAKE_AUTH === 'true' ? 'test' : auth].join('/')
      return [{ tag: 'meta', attrs: { name: 'quil-release', content } }]
    },
  }],
  server: {
    port: 5173,
  },
})
