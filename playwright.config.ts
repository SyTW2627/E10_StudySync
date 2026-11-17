import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.test.local' });

import { defineConfig, devices } from '@playwright/test';

// Navegador de los tests:
//  - En CI (GitHub Actions, Linux): el Chromium que instala Playwright.
//  - En local: el Google Chrome instalado. En Windows 11 el Chromium que descarga Playwright puede
//    estar bloqueado por Smart App Control, y así todo el equipo prueba con el mismo navegador.
//  - Si alguien no tiene Chrome, puede cambiarlo en su .env.test.local con PW_CHANNEL=msedge
//    (o PW_CHANNEL=chromium para usar el de Playwright).
const canal = process.env.PW_CHANNEL || (process.env.CI ? undefined : 'chrome');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    storageState: 'e2e/.auth/user.json',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: canal } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
  globalSetup: './e2e/global-setup.ts',
});
