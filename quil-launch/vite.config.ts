import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// Separate entry and isolated public directory. Never emit the workspace bundle.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  server: { host: '127.0.0.1', port: 4180, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
})
