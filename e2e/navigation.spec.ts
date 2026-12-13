import { test, expect } from '@playwright/test';

// Con la sesión guardada por global-setup (el config la aplica a todos los specs)

test('con sesión, /login lleva directamente a la página principal', async ({ page }) => {
  await page.goto('/login');
  await expect(page).not.toHaveURL(/\/login/);
});

test.describe('las pantallas principales cargan', () => {
  const pantallas = [
    { ruta: '/explore-rooms', titulo: 'Explorar salas' },
    { ruta: '/history', titulo: 'Historial de estudio' },
  ];

  for (const { ruta, titulo } of pantallas) {
    test(`${ruta} muestra «${titulo}»`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
    });
  }

  test('/ muestra la cabecera con la navegación', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'Historial' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Logros' })).toBeVisible();
  });
});

test('la cabecera lleva a Historial y a Logros', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation');

  await nav.getByRole('link', { name: 'Historial' }).click();
  await expect(page).toHaveURL(/\/history$/);

  await nav.getByRole('link', { name: 'Logros' }).click();
  await expect(page).toHaveURL(/\/logros$/);
});

test('el menú de usuario se abre al pulsar el perfil', async ({ page }) => {
  await page.goto('/');
  await page.getByText(/Nivel \d+/).click();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
});
