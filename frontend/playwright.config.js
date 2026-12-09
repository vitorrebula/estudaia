import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: '../docs/results/e2e.json' }]],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'edge-like (chromium 1366)', use: { ...devices['Desktop Edge'], channel: undefined, viewport: { width: 1366, height: 768 } } },
    { name: 'celular 360px', use: { ...devices['Galaxy S8'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: [
    { command: 'node ../backend/test/support/e2eServer.js', port: 3001, reuseExistingServer: false },
    { command: 'npx vite build && npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
  ],
});
