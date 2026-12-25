import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['testy/**/*.test.ts'], testTimeout: 60_000, hookTimeout: 60_000 },
})
