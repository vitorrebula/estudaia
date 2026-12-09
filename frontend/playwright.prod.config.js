// CTI25: fluxo ponta a ponta no ambiente hospedado (Gemini real). Uso: npx playwright test -c playwright.prod.config.js
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-prod',
  timeout: 120000,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: '../docs/results/prod.json' }]],
  use: { baseURL: process.env.PROD_URL || 'https://estudaia-lilac.vercel.app', locale: 'pt-BR' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } },
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 780 } } },
  ],
});
