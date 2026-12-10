// spec: specs/flujo-completo.plan.md (grupo 3)
// seed: e2e/seed.spec.ts
import { test, expect } from '@playwright/test';
import {
  ASIGNATURA,
  GRADO,
  abrirCrearSala,
  crearSala,
  nombreUnico,
  salirDeSala,
  salirYVolverAlInicio,
} from './salas';

// PNG de 1x1 píxeles: lo más pequeño que el panel de ficheros acepta como PNG real
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

// Todos estos tests entran en salas con el MISMO usuario: se ejecutan en orden y en un solo
// worker para que nunca esté en dos salas a la vez (ver el plan).
test.describe.configure({ mode: 'default' });
test.setTimeout(90_000);

test.describe('Ciclo de vida de una sala', () => {
  test('crear sala valida el formulario', async ({ page }) => {
    // 1. Pulsar «Crear sala» y enviar el formulario vacío
    await page.goto('/');
    const dialogo = await abrirCrearSala(page);
    const asignatura = dialogo.getByLabel('Asignatura');
    await expect(asignatura).toBeDisabled();

    await dialogo.getByRole('button', { name: 'Crear sala →' }).click();
    await expect(dialogo.getByText('El nombre necesita al menos 3 caracteres.')).toBeVisible();
    await expect(dialogo.getByText('Elige una asignatura.')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);

    // 2. Elegir un grado: se habilitan sus asignaturas
    await dialogo.getByLabel('Grado').selectOption(GRADO);
    await expect(asignatura).toBeEnabled();
    await expect(asignatura.getByRole('option', { name: ASIGNATURA, exact: true })).toHaveCount(1);

    // 3. El preset «Intenso» rellena los tiempos del Pomodoro
    await dialogo.getByRole('button', { name: 'Intenso (50/10/20)' }).click();
    await expect(dialogo.getByRole('spinbutton', { name: 'Estudio' })).toHaveValue('50');
    await expect(dialogo.getByRole('spinbutton', { name: 'Desc. corto' })).toHaveValue('10');
    await expect(dialogo.getByRole('spinbutton', { name: 'Desc. largo' })).toHaveValue('20');

    await dialogo.getByRole('button', { name: 'Clásico (25/5/15)' }).click();
    await expect(dialogo.getByRole('spinbutton', { name: 'Estudio' })).toHaveValue('25');

    // Cerrar sin crear nada
    await dialogo.getByRole('button', { name: 'Close' }).click();
    await expect(dialogo).toBeHidden();
  });

  test('flujo completo de una sesión de estudio', async ({ page }) => {
    const nombre = nombreUnico('E2E sesión');

    // 1. Crear una sala pública: se entra directamente en ella
    await crearSala(page, { nombre, descripcion: 'Sala creada por los tests E2E' });
    await expect(page.getByText('Sala publica · creada por @')).toBeVisible();
    await expect(page.getByText(ASIGNATURA, { exact: true })).toBeVisible();
    await expect(page.getByText('1/10')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pizarra colaborativa' })).toBeVisible();

    // 2. Escribir en el chat
    const chat = page.getByRole('log', { name: 'Mensajes del chat' });
    await expect(chat.getByText('Aún no hay mensajes. ¡Saluda a tus compañeros!')).toBeVisible();
    const enviar = page.getByRole('button', { name: 'Enviar mensaje' });
    await expect(enviar).toBeDisabled();
    await page.getByRole('textbox', { name: 'Escribe un mensaje' }).fill('Hola desde E2E');
    await expect(enviar).toBeEnabled();
    await page.getByRole('textbox', { name: 'Escribe un mensaje' }).press('Enter');
    await expect(chat.getByText('Hola desde E2E')).toBeVisible();
    await expect(chat.getByText('Tú', { exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Escribe un mensaje' })).toBeEmpty();

    // 3. Iniciar el Pomodoro (el creador es quien lo controla)
    const pomodoro = page.getByRole('complementary');
    await expect(pomodoro.getByText('Estudio', { exact: true })).toBeVisible();
    await expect(pomodoro.getByText('25:00')).toBeVisible();
    await expect(pomodoro.getByText(/controla el temporizador/)).toBeVisible();
    await pomodoro.getByRole('button', { name: 'Iniciar' }).click();
    await expect(pomodoro.getByRole('button', { name: 'Pausar' })).toBeVisible();
    await expect(pomodoro.getByText(/^24:\d\d$/)).toBeVisible({ timeout: 10_000 });

    // 4. Pausar y saltar a la siguiente fase
    await pomodoro.getByRole('button', { name: 'Pausar' }).click();
    await expect(pomodoro.getByRole('button', { name: 'Iniciar' })).toBeVisible();
    await pomodoro.getByRole('button', { name: 'Saltar fase' }).click();
    await expect(pomodoro.getByText('Descanso corto')).toBeVisible();
    await expect(pomodoro.getByText('05:00')).toBeVisible();

    // 5. Un formato no permitido se rechaza
    const ficheros = page.getByRole('region', { name: 'Archivos de la sesión' });
    await expect(ficheros.getByText('0 archivos · 0 B')).toBeVisible();
    let selector = page.waitForEvent('filechooser');
    await ficheros.getByRole('button', { name: 'Subir archivo' }).click();
    await (await selector).setFiles({
      name: 'nota-e2e.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hola'),
    });
    await expect(ficheros.getByRole('alert')).toContainText('Formato no permitido');
    await ficheros.getByRole('button', { name: 'Cerrar aviso' }).click();
    await expect(ficheros.getByRole('alert')).toBeHidden();

    // 6. Subir un PNG
    selector = page.waitForEvent('filechooser');
    await ficheros.getByRole('button', { name: 'Subir archivo' }).click();
    await (await selector).setFiles({ name: 'apuntes-e2e.png', mimeType: 'image/png', buffer: PNG_1PX });
    await expect(ficheros.getByText('1 archivo · 70 B')).toBeVisible({ timeout: 20_000 });
    await expect(ficheros.getByText('apuntes-e2e.png')).toBeVisible();
    await expect(ficheros.getByText('PNG · 70 B')).toBeVisible();

    // 7. Eliminarlo
    await ficheros.getByRole('button', { name: 'Eliminar apuntes-e2e.png' }).click();
    await expect(ficheros.getByText('0 archivos · 0 B')).toBeVisible({ timeout: 20_000 });
    await expect(ficheros.getByText('apuntes-e2e.png')).toBeHidden();

    // 8. Salir: resumen de la sesión
    await salirDeSala(page);
    await expect(page.getByText(`Has salido de ${nombre}`)).toBeVisible();
    await expect(page.getByText('Tiempo estudiado')).toBeVisible();
    await expect(page.getByText('Pomodoros', { exact: true })).toBeVisible();
    // Puede aparecer más de una vez (XP total y logros desbloqueados en la sesión)
    await expect(page.getByText(/\+\d+ XP/).first()).toBeVisible();
    await expect(page.getByText('La sesión se ha guardado en tu historial')).toBeVisible();

    // 9. «Ver historial» lleva al historial
    await page.getByRole('link', { name: 'Ver historial' }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(page.getByRole('heading', { name: 'Historial de estudio' })).toBeVisible();
  });

  test('una sala pública aparece en Explorar mientras está abierta', async ({ page, context }) => {
    const nombre = nombreUnico('E2E pública');

    // 1. Crear la sala y, en otra pestaña, buscarla en Explorar
    await crearSala(page, { nombre });

    const explorar = await context.newPage();
    await explorar.goto('/explore-rooms');
    await expect(explorar.getByRole('heading', { name: 'Explorar salas' })).toBeVisible();
    const buscador = explorar.getByRole('textbox', { name: 'Busca por asignatura, tema o nombre de sala' });
    await buscador.fill(nombre);
    const tarjeta = explorar.getByRole('heading', { level: 3, name: nombre });
    await expect(tarjeta).toBeVisible({ timeout: 20_000 });
    const card = explorar.locator('div.rounded-2xl', { has: tarjeta });
    await expect(card.getByText('Pública', { exact: true })).toBeVisible();
    await expect(card.getByText(ASIGNATURA)).toBeVisible();
    await expect(card.getByText(/1\/10/)).toBeVisible();

    // 2. Una búsqueda sin resultados
    await buscador.fill('no-existe-ninguna-sala-con-este-nombre');
    await expect(explorar.getByText('No hay salas disponibles')).toBeVisible();

    // 3. Pulsar la tarjeta lleva a la sala
    await buscador.fill(nombre);
    await tarjeta.click();
    await explorar.waitForURL(/\/sala\//);
    await expect(explorar.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
    await explorar.close();

    // 4. Al salir el último participante, la sala desaparece de Explorar
    await salirYVolverAlInicio(page);
    await page.goto('/explore-rooms');
    await page.getByRole('textbox', { name: 'Busca por asignatura, tema o nombre de sala' }).fill(nombre);
    await expect(page.getByText('No hay salas disponibles')).toBeVisible({ timeout: 20_000 });
  });

  test('sala privada con código de acceso', async ({ page, context }) => {
    const nombre = nombreUnico('E2E privada');

    // 1. Crear una sala privada: el creador ve el código de acceso
    await crearSala(page, { nombre, privada: { password: 'clave-e2e-123' } });
    await expect(page.getByText('Sala privada · creada por @')).toBeVisible();
    await expect(page.getByText('Código:')).toBeVisible();
    const codigo = (await page.getByText('Código:').locator('xpath=following-sibling::span').textContent())!.trim();
    expect(codigo).toMatch(/^[A-Z0-9]{7}$/);

    // 2. Con un código erróneo no se entra
    const otra = await context.newPage();
    await otra.goto('/');
    await otra.getByRole('button', { name: 'Unirse con código' }).click();
    const dialogo = otra.getByRole('dialog');
    await expect(dialogo.getByRole('heading', { name: 'Unirse a sala privada' })).toBeVisible();
    await dialogo.getByLabel('Código de acceso').fill('ZZZZZZZ');
    await dialogo.getByRole('button', { name: 'Entrar' }).click();
    await expect(dialogo.getByText('Código inválido o sala no disponible')).toBeVisible();

    // 3. Con el código correcto se entra en la misma sala
    await dialogo.getByLabel('Código de acceso').fill(codigo);
    await dialogo.getByRole('button', { name: 'Entrar' }).click();
    await otra.waitForURL(/\/sala\//, { timeout: 30_000 });
    await expect(otra.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
    expect(otra.url()).toBe(page.url());

    // 4. Explorar solo lista salas públicas: la privada no aparece aunque esté abierta
    await otra.goto('/explore-rooms');
    await otra.getByRole('textbox', { name: 'Busca por asignatura, tema o nombre de sala' }).fill(nombre);
    await expect(otra.getByText('No hay salas disponibles')).toBeVisible({ timeout: 20_000 });
    await expect(otra.getByRole('heading', { level: 3, name: nombre })).toHaveCount(0);
    await otra.close();

    await page.bringToFront();
    await salirYVolverAlInicio(page);
  });
});
