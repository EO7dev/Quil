import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx,js}'],
    setupFiles: ['tests/setup-persistence.ts', 'tests/setup-dom.ts'],
  },
})
