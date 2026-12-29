import { defineConfig } from 'vitest/config'

/** The Firestore rules, against the local emulator: npm run test:rules. Needs Java 21 or newer. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['firestore/**/*.test.ts'],
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
})
