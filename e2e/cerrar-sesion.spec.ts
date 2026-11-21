import { test, expect } from '@playwright/test';
import { iniciarSesion } from './helpers';

// Corre en su propio proyecto y el último (ver playwright.config.ts): signOut() invalida todas
// las sesiones del usuario de pruebas. Inicia sesión por su cuenta, sin usar la guardada.
test.use({ storageState: { cookies: [], origins: [] } });

test('cerrar sesión devuelve a /login y bloquea las rutas privadas', async ({ page }) => {
  await iniciarSesion(page, process.env.TEST_EMAIL!, process.env.TEST_PASSWORD!);
  await page.waitForURL('**/');

  await page.getByText(/Nivel \d+/).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/history');
  await expect(page).toHaveURL(/\/login$/);
});
