import { test, expect } from '@playwright/test';
import { irALogin, iniciarSesion } from './helpers';

// Estos tests parten SIN sesión (el config da a todos la del usuario de pruebas)
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('pantalla de acceso', () => {
  test.beforeEach(async ({ page }) => {
    await irALogin(page);
  });

  test('muestra el formulario de inicio de sesión', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
    await expect(page.getByLabel('Correo institucional')).toBeVisible();
    await expect(page.getByLabel('Contraseña')).toBeVisible();
  });

  test('el botón está desactivado hasta tener correo y contraseña', async ({ page }) => {
    const entrar = page.getByRole('button', { name: /iniciar sesión →/i });
    await expect(entrar).toBeDisabled();

    await page.getByLabel('Correo institucional').fill('alu0101234567@ull.edu.es');
    await expect(entrar).toBeDisabled();

    await page.getByLabel('Contraseña').fill('algo');
    await expect(entrar).toBeEnabled();
  });

  test('un correo sin @ muestra el error en vivo', async ({ page }) => {
    await page.getByLabel('Correo institucional').fill('correo-sin-arroba');
    await expect(page.getByText('Introduce un correo válido')).toBeVisible();
  });

  test('el ojo muestra y oculta la contraseña', async ({ page }) => {
    const password = page.getByLabel('Contraseña');
    await password.fill('secreta');
    await expect(password).toHaveAttribute('type', 'password');

    await page.getByLabel('Contraseña').locator('xpath=following-sibling::button').click();
    await expect(password).toHaveAttribute('type', 'text');
  });

  test('credenciales incorrectas muestran un error y no entran', async ({ page }) => {
    await page.getByLabel('Correo institucional').fill('no-existe@ull.edu.es');
    await page.getByLabel('Contraseña').fill('contraseña-incorrecta-123');
    await page.getByRole('button', { name: /iniciar sesión →/i }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('con credenciales correctas entra en la aplicación', async ({ page }) => {
    await iniciarSesion(page, process.env.TEST_EMAIL!, process.env.TEST_PASSWORD!);

    await page.waitForURL('**/');
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('la pestaña «Crear cuenta» abre el registro y se puede volver', async ({ page }) => {
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByRole('heading', { name: 'Crea tu cuenta' })).toBeVisible();

    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Bienvenido de nuevo' })).toBeVisible();
  });

  test('«¿Olvidaste tu contraseña?» abre la recuperación', async ({ page }) => {
    await page.getByRole('button', { name: '¿Olvidaste tu contraseña?' }).click();
    await expect(page.getByLabel('Correo institucional')).toBeVisible();
    await expect(page.getByRole('button', { name: /iniciar sesión →/i })).toHaveCount(0);
  });
});

test.describe('rutas protegidas sin sesión', () => {
  for (const ruta of ['/', '/profile', '/logros', '/history', '/explore-rooms']) {
    test(`${ruta} redirige a /login`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/login$/);
    });
  }
});
