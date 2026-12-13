// spec: specs/flujo-completo.plan.md (grupo 5)
// seed: e2e/seed.spec.ts
import { test, expect, type Page } from '@playwright/test';

async function abrirMenuUsuario(page: Page) {
  await page.goto('/');
  await page.getByText(/Nivel \d+/).click();
  await expect(page.getByRole('link', { name: 'Ver perfil' })).toBeVisible();
}

async function abrirInvitarAmigo(page: Page) {
  await abrirMenuUsuario(page);
  await page.getByRole('button', { name: 'Invitar a amigos' }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByRole('heading', { name: 'Añadir amigo' })).toBeVisible();
  return dialogo;
}

test.describe('Social', () => {
  test('invitar a un usuario que no existe muestra un error', async ({ page }) => {
    // 1. Abrir el diálogo: el botón empieza desactivado
    const dialogo = await abrirInvitarAmigo(page);
    const enviar = dialogo.getByRole('button', { name: 'Enviar solicitud' });
    await expect(enviar).toBeDisabled();

    // 2. Un usuario inexistente
    await dialogo.getByRole('textbox', { name: 'Nombre de usuario' }).fill('nadie-e2e-inexistente');
    await expect(enviar).toBeEnabled();
    await enviar.click();
    await expect(
      dialogo.getByText('No existe ningún usuario con el nombre "@nadie-e2e-inexistente".'),
    ).toBeVisible();

    // 3. Cerrar
    await dialogo.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await expect(dialogo).toBeHidden();
  });

  test('no se puede enviar una solicitud a uno mismo', async ({ page }) => {
    // El modal busca por perfiles.nombre (no por el handle del correo): se lee de Ajustes
    await page.goto('/settings');
    const usuario = (
      await page.getByRole('textbox', { name: 'Nombre de usuario' }).inputValue()
    ).trim();
    expect(usuario).not.toBe('');

    const dialogo = await abrirInvitarAmigo(page);
    await dialogo.getByRole('textbox', { name: 'Nombre de usuario' }).fill(usuario);
    await dialogo.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(
      dialogo.getByText('No puedes enviarte una solicitud de amistad a ti mismo.'),
    ).toBeVisible();
  });

  test('el menú de usuario lleva al perfil y a los ajustes', async ({ page }) => {
    await abrirMenuUsuario(page);
    await page.getByRole('link', { name: 'Ver perfil' }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole('heading', { name: 'Actividad de estudio' })).toBeVisible();

    await abrirMenuUsuario(page);
    await page.getByRole('link', { name: 'Ajustes' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
  });

  test('el panel de notificaciones se abre', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Notificaciones' }).click();
    await expect(page.getByRole('heading', { name: 'Notificaciones' })).toBeVisible();
  });
});
