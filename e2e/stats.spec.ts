// spec: specs/flujo-completo.plan.md (grupo 4)
// seed: e2e/seed.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Estadísticas: inicio, historial, logros y perfil', () => {
  test('el inicio muestra las estadísticas y lleva a Explorar', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Encuentra tu sala y empieza a sincronizar con tus estudios' }),
    ).toBeVisible();
    await expect(page.getByText('Horas esta semana')).toBeVisible();
    await expect(page.getByText('Racha de estudio')).toBeVisible();
    await expect(page.getByText('Pomodoros completados')).toBeVisible();
    await expect(page.getByText(/^\d+ activas?$/)).toBeVisible();

    await page.getByRole('link', { name: 'Ver todas →' }).click();
    await expect(page).toHaveURL(/\/explore-rooms$/);
    await expect(page.getByRole('heading', { name: 'Explorar salas' })).toBeVisible();
  });

  test('Explorar tiene buscador y filtros', async ({ page }) => {
    await page.goto('/explore-rooms');
    await expect(page.getByText(/salas? abiertas? ahora mismo en la ULL/)).toBeVisible();
    for (const filtro of ['Todas', 'Mi grado', 'Con plazas libres', 'Estudiando ahora', 'En descanso']) {
      await expect(page.getByRole('button', { name: filtro, exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'En descanso', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Busca por asignatura, tema o nombre de sala' })
      .fill('zzz-sala-que-no-existe');
    await expect(page.getByText('No hay salas disponibles')).toBeVisible();
    await expect(page.getByText('Prueba con otros filtros o crea una nueva sala')).toBeVisible();
  });

  test('el historial cambia de periodo', async ({ page }) => {
    await page.goto('/history');
    await expect(page.getByRole('heading', { name: 'Historial de estudio' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sesiones recientes' })).toBeVisible();

    for (const periodo of ['Mes', 'Cuatrimestre', 'Semana']) {
      await page.getByRole('button', { name: periodo, exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Historial de estudio' })).toBeVisible();
    }

    await page.getByRole('button', { name: 'Periodo anterior' }).click();
    await expect(page.getByRole('button', { name: 'Periodo siguiente' })).toBeEnabled();
    await page.getByRole('button', { name: 'Periodo siguiente' }).click();
  });

  test('los logros se filtran por estado', async ({ page }) => {
    await page.goto('/logros');
    await expect(page.getByRole('heading', { level: 1, name: /^Nivel \d+/ })).toBeVisible();

    const total = page.getByRole('button', { name: /^Todos · \d+$/ });
    await expect(total).toBeVisible();
    const tarjetas = page.getByRole('heading', { level: 3 });
    const nTotal = Number((await total.textContent())!.match(/\d+/)![0]);
    await expect(tarjetas).toHaveCount(nTotal);

    // Cada filtro muestra tantas tarjetas como indica su contador
    for (const filtro of ['Desbloqueados', 'En progreso', 'Bloqueados']) {
      const boton = page.getByRole('button', { name: new RegExp(`^${filtro} · \\d+$`) });
      const n = Number((await boton.textContent())!.match(/\d+/)![0]);
      await boton.click();
      await expect(tarjetas).toHaveCount(n);
    }

    await total.click();
    await expect(tarjetas).toHaveCount(nTotal);
  });

  test('el perfil muestra al usuario y su actividad', async ({ page }) => {
    await page.goto('/profile');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/^@\S+$/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar perfil' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Actividad de estudio' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Horas por asignatura' })).toBeVisible();
  });
});
