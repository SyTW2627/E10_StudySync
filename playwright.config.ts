import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.test.local' });

import { defineConfig, devices } from '@playwright/test';
import { canal } from './e2e/canal';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'html',
  use: {
    baseURL: 'http://localhost:3000',
    storageState: 'e2e/.auth/user.json',
    trace: 'on-first-retry',
  },
  projects: [
    // Todo menos el cierre de sesión
    {
      name: 'chromium',
      testIgnore: /cerrar-sesion\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], channel: canal },
    },
    // signOut() cierra TODAS las sesiones del usuario (alcance global de Supabase), lo que
    // invalidaría la sesión guardada que usan los demás specs. Por eso corre el último.
    {
      name: 'cerrar-sesion',
      testMatch: /cerrar-sesion\.spec\.ts/,
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'], channel: canal },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
  globalSetup: './e2e/global-setup.ts',
});
