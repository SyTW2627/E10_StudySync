import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

const rpc = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ rpc }),
}));

import { iniciarSesionSala, finalizarSesionSala } from '@/lib/salas/sesiones-actions';

beforeEach(() => vi.clearAllMocks());

describe('iniciarSesionSala', () => {
  it('devuelve los datos de la sesión cuando la RPC tiene éxito', async () => {
    const sesion = { id: 'ses-1', entrada: '2026-11-19T10:00:00Z' };
    rpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({ data: sesion, error: null }),
    });

    const res = await iniciarSesionSala('sala-1');

    expect(rpc).toHaveBeenCalledWith('iniciar_sesion_sala', { p_sala_id: 'sala-1' });
    expect(res).toEqual({ data: sesion });
  });

  it('devuelve el mensaje de error si la RPC falla', async () => {
    rpc.mockReturnValue({
      single: vi.fn().mockResolvedValue({ data: null, error: { message: 'No autenticado' } }),
    });

    const res = await iniciarSesionSala('sala-1');

    expect(res).toEqual({ error: 'No autenticado' });
  });
});

describe('finalizarSesionSala', () => {
  const resumenMock = {
    minutos: 45,
    xp_minutos: 45,
    xp_logros: 80,
    xp_ganada: 125,
    xp_anterior: 100,
    xp_total: 225,
    pomodoros: 2,
    companeros: 3,
    nuevos_logros: [],
  };

  it('cierra la sesión, ejecuta salir_sala, revalida rutas y devuelve el resumen', async () => {
    rpc
      .mockResolvedValueOnce({ data: resumenMock, error: null })
      .mockResolvedValueOnce({ data: null, error: null });

    const res = await finalizarSesionSala('ses-1', 'sala-1');

    expect(rpc).toHaveBeenNthCalledWith(1, 'finalizar_sesion_sala', { p_sesion_id: 'ses-1' });
    expect(rpc).toHaveBeenNthCalledWith(2, 'salir_sala', { p_sala_id: 'sala-1' });
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/historial');
    expect(revalidatePath).toHaveBeenCalledWith('/logros');
    expect(res).toEqual({ data: resumenMock });
  });

  it('corta y devuelve error si falla finalizar_sesion_sala (no llama a salir_sala)', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Sesión no encontrada' } });

    const res = await finalizarSesionSala('ses-1', 'sala-1');

    expect(res).toEqual({ error: 'Sesión no encontrada' });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('devuelve error si falla salir_sala tras cerrar la sesión', async () => {
    rpc
      .mockResolvedValueOnce({ data: resumenMock, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Error al salir' } });

    const res = await finalizarSesionSala('ses-1', 'sala-1');

    expect(res).toEqual({ error: 'Error al salir' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});