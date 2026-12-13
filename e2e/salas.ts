import { expect, type Page } from '@playwright/test';

// Ayudas para los specs que entran en salas. El usuario de pruebas es el mismo en todos los
// specs y las salas se crean contra un Supabase compartido, así que:
//  - cada sala lleva un nombre único (nombreUnico) para encontrarla sin confundirla con otras;
//  - cada test sale de las salas que crea (salirDeSala): al quedarse vacía, la sala se cierra
//    sola y deja de aparecer en Explorar.

export const GRADO = 'Grado en Ingeniería Informática';
export const ASIGNATURA = 'Álgebra';

export function nombreUnico(prefijo = 'E2E') {
  return `${prefijo} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

type OpcionesSala = {
  nombre: string;
  descripcion?: string;
  privada?: { password: string };
};

// Abre «Crear sala» desde la página principal (o desde la que esté abierta, si tiene el botón)
export async function abrirCrearSala(page: Page) {
  await page.getByRole('button', { name: 'Crear sala →' }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo.getByRole('heading', { name: 'Crear sala' })).toBeVisible();
  return dialogo;
}

// Crea una sala desde la página principal y espera a estar dentro. Devuelve su id.
export async function crearSala(page: Page, { nombre, descripcion, privada }: OpcionesSala) {
  await page.goto('/');
  const dialogo = await abrirCrearSala(page);

  await dialogo.getByRole('textbox', { name: 'Nombre de la sala' }).fill(nombre);
  if (descripcion) {
    await dialogo.getByRole('textbox', { name: 'Descripción (opcional)' }).fill(descripcion);
  }
  await dialogo.getByLabel('Grado').selectOption(GRADO);
  // Las asignaturas se cargan al elegir el grado
  await expect(dialogo.getByLabel('Asignatura')).toBeEnabled();
  await dialogo.getByLabel('Asignatura').selectOption(ASIGNATURA);

  if (privada) {
    await dialogo.getByLabel('Privacidad').selectOption({ label: 'Privada: se entra con contraseña' });
    await dialogo.locator('#sala-password').fill(privada.password);
  }

  await dialogo.getByRole('button', { name: 'Crear sala →' }).click();
  await page.waitForURL(/\/sala\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();

  return page.url().split('/sala/')[1];
}

// Pulsa «Salir» en la sala y espera al resumen de la sesión
export async function salirDeSala(page: Page) {
  await page.getByRole('button', { name: 'Salir', exact: true }).click();
  await expect(page.getByRole('heading', { name: /¡Buena sesión/ })).toBeVisible({
    timeout: 30_000,
  });
}

// Sale de la sala y vuelve al inicio (para limpiar al acabar un test)
export async function salirYVolverAlInicio(page: Page) {
  await salirDeSala(page);
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await page.waitForURL((url) => url.pathname === '/');
}
