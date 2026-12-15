import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3417';
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: { baseURL, permissions: ['clipboard-read', 'clipboard-write'] },
  reporter: [['list'], ['json', { outputFile: 'test-results/browser.json' }]],
  webServer: {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3417',
    url: baseURL,
    reuseExistingServer: false,
    env: { DATABASE_URL: '', PGLITE_DIR: 'memory://', VERCEL: '' },
  },
});
