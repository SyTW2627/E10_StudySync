// spec: specs/flujo-completo.plan.md (grupo 2)
import { test, expect } from '@playwright/test';
import { irALogin } from './helpers';

// Sin sesión. El registro no se llega a enviar: crearía una cuenta real y el paso 2 necesita
// el código OTP que llega por correo.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Registro y recuperación', () => {
  test.beforeEach(async ({ page }) => {
    await irALogin(page);
  });

  test('el registro valida los campos del paso 1', async ({ page }) => {
    // 1. Abrir «Crear cuenta»
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByRole('heading', { name: 'Crea tu cuenta' })).toBeVisible();
    const crear = page.getByRole('button', { name: 'Crear cuenta →' });
    await expect(crear).toBeDisabled();

    // 2. Datos inválidos: cada campo muestra su error
    await page.getByLabel('Nombre de usuario').fill('ab');
    await page.getByLabel('Correo institucional').fill('correo-sin-arroba');
    await page.locator('#reg-password').fill('corta');
    await expect(page.getByText('El nombre debe tener al menos 3 caracteres')).toBeVisible();
    await expect(page.getByText('Introduce un correo válido')).toBeVisible();
    await expect(page.getByText('La contraseña debe tener mínimo 8 caracteres')).toBeVisible();
    await expect(crear).toBeDisabled();

    // 3. Corregirlos quita los errores
    await page.getByLabel('Nombre de usuario').fill('usuario-e2e');
    await page.getByLabel('Correo institucional').fill('alu0100000000@ull.edu.es');
    await page.locator('#reg-password').fill('Contraseña-larga-123');
    await expect(page.getByText('El nombre debe tener al menos 3 caracteres')).toBeHidden();
    await expect(page.getByText('Introduce un correo válido')).toBeHidden();
    await expect(page.getByText('La contraseña debe tener mínimo 8 caracteres')).toBeHidden();
  });

  test('la recuperación de contraseña se abre y vuelve al login', async ({ page }) => {
    // 1. Abrir la recuperación
    await page.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click();
    await expect(page.getByRole('heading', { name: 'Recupera tu contraseña' })).toBeVisible();
    const enviar = page.getByRole('button', { name: 'Enviar código →' });
    await expect(enviar).toBeDisabled();
    await page.getByLabel('Correo institucional').fill('alu0100000000@ull.edu.es');
    await expect(enviar).toBeEnabled();

    // 2. Volver al inicio de sesión
    await page.getByRole('button', { name: 'Volver a iniciar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
  });
});
