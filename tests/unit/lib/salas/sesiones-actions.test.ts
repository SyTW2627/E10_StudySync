import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({
  revalidatePath: (...a: unknown[]) => revalidatePath(...a),
}));

const limpiarFicherosSiSalaDesactivada = vi.fn();
vi.mock('@/lib/ficheros/limpieza-servidor', () => ({
  limpiarFicherosSiSalaDesactivada: (...a: unknown[]) => limpiarFicherosSiSalaDesactivada(...a),
}));

const rpc = vi.fn();
const getUser = vi.fn();
const neq = vi.fn();
const eq = vi.fn();
const select = vi.fn();
const from = vi.fn();

const supabaseMock = {
  rpc,
  auth: { getUser },
  from,
};

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => supabaseMock),
}));

import {
  abandonarSala,
  finalizarSesionSala,
  iniciarSesionSala,
} from '@/lib/salas/sesiones-actions';

beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: 'u-1' } } });
  neq.mockResolvedValue({ count: 0, error: null });
  eq.mockReturnValue({ neq });
  select.mockReturnValue({ eq });
  from.mockReturnValue({ select });
  limpiarFicherosSiSalaDesactivada.mockResolvedValue({ eliminados: 0 });
});

describe('iniciarSesionSala', () => {
  it('devuelve los datos de la sesión cuando la RPC tiene éxito', async () => {
    const sesion = { id: 'ses-1', entrada: '2026-11-19T10:00:00Z' };
    rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({ data: sesion, error: null }),
    });

    const res = await iniciarSesionSala('sala-1');

    expect(rpc).toHaveBeenCalledWith('iniciar_sesion_sala', { p_sala_id: 'sala-1' });
    expect(res).toEqual({ data: sesion });
  });

  it('devuelve el mensaje de error si la RPC falla', async () => {
    rpc.mockReturnValueOnce({
      single: vi.fn().mockResolvedValueOnce({ data: null, error: { message: 'No autenticado' } }),
    });

    const res = await iniciarSesionSala('sala-1');

    expect(res).toEqual({ error: 'No autenticado' });
  });
});

describe('finalizarSesionSala', () => {
  it('cierra la sesión, revalida rutas y devuelve el resumen sin llamar a salir_sala', async () => {
    const resumen = {
      minutos: 30,
      xp_minutos: 30,
      xp_logros: 0,
      xp_ganada: 30,
      xp_anterior: 100,
      xp_total: 130,
      pomodoros: 1,
      companeros: 2,
      nuevos_logros: [],
    };
    rpc.mockResolvedValueOnce({ data: resumen, error: null });

    const res = await finalizarSesionSala('ses-1');

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('finalizar_sesion_sala', { p_sesion_id: 'ses-1' });
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/history');
    expect(revalidatePath).toHaveBeenCalledWith('/logros');
    expect(res).toEqual({ data: resumen });
  });

  it('devuelve error sin revalidar si falla finalizar_sesion_sala', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Sesión no encontrada' } });

    const res = await finalizarSesionSala('ses-1');

    expect(res).toEqual({ error: 'Sesión no encontrada' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('abandonarSala', () => {
  it('devuelve error si no hay usuario autenticado', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });

    const res = await abandonarSala('sala-1');

    expect(res).toEqual({ error: 'No autenticado' });
    expect(rpc).not.toHaveBeenCalled();
    expect(limpiarFicherosSiSalaDesactivada).not.toHaveBeenCalled();
  });

  it('sale con salir_sala y después limpia los ficheros si la sala quedó desactivada', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    limpiarFicherosSiSalaDesactivada.mockResolvedValueOnce({ eliminados: 3 });

    const res = await abandonarSala('sala-1');

    expect(rpc).toHaveBeenCalledWith('salir_sala', { p_sala_id: 'sala-1' });
    expect(limpiarFicherosSiSalaDesactivada).toHaveBeenCalledWith('sala-1');
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(
      limpiarFicherosSiSalaDesactivada.mock.invocationCallOrder[0]
    );
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/history');
    expect(revalidatePath).toHaveBeenCalledWith('/logros');
    expect(res).toEqual({ ok: true });
  });

  it('registra console.error si falla la limpieza pero la salida sigue siendo correcta', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: null });
    limpiarFicherosSiSalaDesactivada.mockResolvedValueOnce({ eliminados: 0, error: 'Fallo Storage' });

    const res = await abandonarSala('sala-1');

    expect(consola).toHaveBeenCalledWith(
      'Error al limpiar los ficheros de la sala vacía:',
      'Fallo Storage'
    );
    expect(res).toEqual({ ok: true });
    consola.mockRestore();
  });

  it('si falla salir_sala no borra ningún fichero ni revalida', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'Error al salir' } });

    const res = await abandonarSala('sala-1');

    expect(res).toEqual({ error: 'Error al salir' });
    expect(limpiarFicherosSiSalaDesactivada).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
