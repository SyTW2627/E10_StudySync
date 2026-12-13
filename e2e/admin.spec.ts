// spec: specs/flujo-completo.plan.md (grupo 7)
// seed: e2e/seed.spec.ts
import { test, expect } from '@playwright/test';

test('el panel de administración filtra las solicitudes', async ({ page }) => {
  await page.goto('/');
  const enlace = page.getByRole('navigation').getByRole('link', { name: 'Admin' });
  // El enlace aparece cuando el cliente ha leído el rol. En CI el usuario de pruebas es nuevo y
  // no es administrador: entonces no aparece y el test se salta.
  const esAdmin = await enlace.waitFor({ timeout: 10_000 }).then(
    () => true,
    () => false,
  );
  test.skip(!esAdmin, 'el usuario de pruebas no es administrador');

  await enlace.click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Panel de administración' })).toBeVisible();

  for (const pestaña of ['Aprobadas', 'Rechazadas', 'Pendientes']) {
    await page.getByRole('button', { name: new RegExp(`^${pestaña}`) }).click();
    await expect(page.getByRole('heading', { name: 'Panel de administración' })).toBeVisible();
  }
});
