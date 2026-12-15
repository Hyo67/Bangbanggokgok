import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.ts'],
    env: { DATABASE_URL: '', VERCEL: '', PGLITE_DIR: 'memory://' },
    testTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['shared/**/*.ts', 'backend/**/*.ts', 'app/api/**/*.ts'],
      reporter: ['text', 'html', 'json-summary', 'lcov'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 70 },
    },
  },
});
