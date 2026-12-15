import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src/', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    env: { DATABASE_URL: '', VERCEL: '', PGLITE_DIR: 'memory://' },
    testTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['src/shared/**/*.ts', 'src/backend/**/*.ts', 'src/app/api/**/*.ts'],
      reporter: ['text', 'html', 'json-summary', 'lcov'],
      thresholds: { lines: 95, statements: 90, functions: 90, branches: 85 },
    },
  },
});
