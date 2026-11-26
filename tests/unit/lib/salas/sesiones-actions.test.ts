import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({
  revalidatePath: (...a: unknown[]) => revalidatePath(...a),
}));

const eliminarTodosLosFicherosSala = vi.fn();
vi.mock('@/lib/ficheros/ficheros-service', () => ({
  eliminarTodosLosFicherosSala: (...a: unknown[]) => eliminarTodosLosFicherosSala(...a),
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
  eliminarTodosLosFicherosSala.mockResolvedValue({ eliminados: 0 });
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
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('devuelve error si falla el conteo de otros participantes', async () => {
    neq.mockResolvedValueOnce({ count: null, error: { message: 'Error de lectura' } });

    const res = await abandonarSala('sala-1');

    expect(res).toEqual({ error: 'Error de lectura' });
    expect(eliminarTodosLosFicherosSala).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('no borra ficheros si quedan otros participantes y ejecuta salir_sala', async () => {
    neq.mockResolvedValueOnce({ count: 2, error: null });
    rpc.mockResolvedValueOnce({ error: null });

    const res = await abandonarSala('sala-1');

    expect(from).toHaveBeenCalledWith('participantes');
    expect(eq).toHaveBeenCalledWith('sala_id', 'sala-1');
    expect(neq).toHaveBeenCalledWith('perfil_id', 'u-1');
    expect(eliminarTodosLosFicherosSala).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith('salir_sala', { p_sala_id: 'sala-1' });
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/history');
    expect(revalidatePath).toHaveBeenCalledWith('/logros');
    expect(res).toEqual({ ok: true });
  });

  it('elimina los ficheros de la sala si es el último participante y ejecuta salir_sala', async () => {
    neq.mockResolvedValueOnce({ count: 0, error: null });
    eliminarTodosLosFicherosSala.mockResolvedValueOnce({ eliminados: 3 });
    rpc.mockResolvedValueOnce({ error: null });

    const res = await abandonarSala('sala-1');

    expect(eliminarTodosLosFicherosSala).toHaveBeenCalledWith(supabaseMock, 'sala-1');
    expect(rpc).toHaveBeenCalledWith('salir_sala', { p_sala_id: 'sala-1' });
    expect(res).toEqual({ ok: true });
  });

  it('registra console.error si falla la limpieza pero continúa ejecutando salir_sala', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    neq.mockResolvedValueOnce({ count: null, error: null });
    eliminarTodosLosFicherosSala.mockResolvedValueOnce({ eliminados: 0, error: 'Fallo Storage' });
    rpc.mockResolvedValueOnce({ error: null });

    const res = await abandonarSala('sala-1');

    expect(consola).toHaveBeenCalledWith(
      'Error al limpiar ficheros de la sala vacía:',
      'Fallo Storage'
    );
    expect(rpc).toHaveBeenCalledWith('salir_sala', { p_sala_id: 'sala-1' });
    expect(res).toEqual({ ok: true });
    consola.mockRestore();
  });

  it('devuelve error sin revalidar si falla la RPC salir_sala', async () => {
    neq.mockResolvedValueOnce({ count: 1, error: null });
    rpc.mockResolvedValueOnce({ error: { message: 'Error al salir' } });

    const res = await abandonarSala('sala-1');

    expect(res).toEqual({ error: 'Error al salir' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});