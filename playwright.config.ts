import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240_000,
  use: {
    baseURL: 'http://localhost:5174',
    launchOptions: { executablePath: '/usr/bin/google-chrome' },
  },
  webServer: { command: 'npx vite --port 5174 --strictPort', port: 5174, reuseExistingServer: true },
});
