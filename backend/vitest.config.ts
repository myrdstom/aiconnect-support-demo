import { defineConfig } from 'vitest/config';

// Each test file starts a Postgres of its own, which takes several seconds on a busy computer.
export default defineConfig({ test: { hookTimeout: 30_000 } });
