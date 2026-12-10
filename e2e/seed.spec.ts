import { test } from '@playwright/test';

// Punto de partida de los escenarios E2E: usuario de pruebas con sesión iniciada
// (storageState de global-setup) en la página principal.
test('seed', async ({ page }) => {
  await page.goto('/');
});
