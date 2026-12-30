import { defineConfig } from 'vitest/config';

// Each test file starts a Postgres of its own, which takes several seconds on a busy computer.
export default defineConfig({
  test: {
    hookTimeout: 30_000,
    coverage: {
      include: ['src/**/*.ts'],
      // Starting the server and connecting to Postgres need a real one, so the browser and Postgres checks cover them.
      exclude: ['src/**/*.test.ts', 'src/main.ts', 'src/db/database.ts', 'src/db/testDatabase.ts'],
      reporter: ['text-summary'],
      thresholds: { statements: 95, branches: 88, functions: 90, lines: 95 },
    },
  },
});
