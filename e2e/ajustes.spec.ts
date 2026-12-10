// spec: specs/flujo-completo.plan.md (grupo 6)
// seed: e2e/seed.spec.ts
import { test, expect } from '@playwright/test';

// Las preferencias se guardan en localStorage: cada test tiene su propio contexto, así que
// no afectan a los demás ni al usuario real.
test.describe('Ajustes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
  });

  test('muestra todas las secciones', async ({ page }) => {
    for (const seccion of ['Cuenta', 'Estudio y Pomodoro', 'Notificaciones', 'Privacidad', 'Apariencia']) {
      await expect(page.getByRole('heading', { level: 2, name: seccion })).toBeVisible();
    }
    await expect(page.getByRole('textbox', { name: 'Correo institucional' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Eliminar cuenta' })).toBeVisible();
  });

  test('los interruptores se conservan al recargar', async ({ page }) => {
    const concentracion = page
      .locator('div', { has: page.getByText('Modo concentración', { exact: true }) })
      .getByRole('switch')
      .last();
    const antes = await concentracion.getAttribute('aria-checked');

    await concentracion.click();
    await expect(concentracion).not.toHaveAttribute('aria-checked', antes!);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
    await expect(concentracion).not.toHaveAttribute('aria-checked', antes!);
  });

  test('el tema oscuro se aplica y se conserva', async ({ page }) => {
    await page.getByRole('button', { name: 'Oscuro' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.getByRole('button', { name: 'Claro' }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  test('«Guardar cambios» solo se activa al editar el nombre', async ({ page }) => {
    const guardar = page.getByRole('button', { name: 'Guardar cambios' });
    const nombre = page.getByRole('textbox', { name: 'Nombre de usuario' });
    const original = await nombre.inputValue();
    await expect(guardar).toBeDisabled();

    await nombre.fill(`${original}x`);
    await expect(guardar).toBeEnabled();

    // Volver al valor original desactiva el botón (no se guarda nada)
    await nombre.fill(original);
    await expect(guardar).toBeDisabled();
  });
});
