import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
const single = vi.fn();
const eq = vi.fn(() => ({ single }));
const select = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ select }));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ rpc, from }),
}));

import {
  iniciarPomodoro,
  pausarPomodoro,
  saltarFasePomodoro,
  type PomodoroEstado,
} from '@/lib/salas/pomodoro-actions';

const estadoMock: PomodoroEstado = {
  sala_id: 'sala-1',
  fase: 'estudio',
  ciclo: 1,
  en_marcha: true,
  inicio_ts: '2026-11-19T12:00:00Z',
  segundos_transcurridos: 0,
  minutos_estudio: 25,
  minutos_descanso_corto: 5,
  minutos_descanso_largo: 15,
};

beforeEach(() => vi.clearAllMocks());

describe.each([
  { nombre: 'iniciarPomodoro', fn: iniciarPomodoro, rpcNombre: 'iniciar_pomodoro' },
  { nombre: 'pausarPomodoro', fn: pausarPomodoro, rpcNombre: 'pausar_pomodoro' },
  { nombre: 'saltarFasePomodoro', fn: saltarFasePomodoro, rpcNombre: 'saltar_fase_pomodoro' },
])('$nombre', ({ fn, rpcNombre }) => {
  it('llama a la RPC y devuelve el estado actualizado de pomodoro', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    single.mockResolvedValueOnce({ data: estadoMock, error: null });

    const res = await fn('sala-1');

    expect(rpc).toHaveBeenCalledWith(rpcNombre, { p_sala_id: 'sala-1' });
    expect(from).toHaveBeenCalledWith('pomodoro');
    expect(eq).toHaveBeenCalledWith('sala_id', 'sala-1');
    expect(res).toEqual({ data: estadoMock });
  });

  it('devuelve error y código si falla la RPC', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'Solo el admin puede controlar', code: 'SL007' } });

    const res = await fn('sala-1');

    expect(res).toEqual({ error: 'Solo el admin puede controlar', code: 'SL007' });
    expect(from).not.toHaveBeenCalled();
  });

  it('devuelve error si falla la lectura posterior del estado', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    single.mockResolvedValueOnce({ data: null, error: { message: 'No encontrado' } });

    const res = await fn('sala-1');

    expect(res).toEqual({ error: 'No encontrado' });
  });
});