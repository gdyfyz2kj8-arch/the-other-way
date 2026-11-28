import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 300_000,
  workers: 2, // full-screen desktop canvases are heavy for a headless machine
  use: {
    baseURL: 'http://localhost:5174',
    launchOptions: { executablePath: '/usr/bin/google-chrome' },
  },
  webServer: { command: 'npx vite --port 5174 --strictPort', port: 5174, reuseExistingServer: true },
});
