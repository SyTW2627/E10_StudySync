import { beforeEach, describe, expect, it, vi } from 'vitest';

const abandonarSala = vi.fn();
vi.mock('@/lib/salas/sesiones-actions', () => ({
  abandonarSala: (...args: unknown[]) => abandonarSala(...args),
}));

import { POST } from '@/app/api/salas/[id]/abandonar/route';

beforeEach(() => vi.clearAllMocks());

describe('POST /api/salas/[id]/abandonar', () => {
  it('devuelve 400 si el id de la sala viene vacío', async () => {
    const res = await POST(
      new Request('http://localhost/api/salas//abandonar', { method: 'POST' }),
      { params: Promise.resolve({ id: '' }) }
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Sala no válida' });
    expect(abandonarSala).not.toHaveBeenCalled();
  });

  it('devuelve 401 si abandonarSala responde No autenticado', async () => {
    abandonarSala.mockResolvedValueOnce({ error: 'No autenticado' });

    const res = await POST(
      new Request('http://localhost/api/salas/s1/abandonar', { method: 'POST' }),
      { params: Promise.resolve({ id: 'sala-1' }) }
    );

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'No autenticado' });
  });

  it('devuelve 500 si abandonarSala devuelve otro error', async () => {
    abandonarSala.mockResolvedValueOnce({ error: 'Fallo de BD' });

    const res = await POST(
      new Request('http://localhost/api/salas/s1/abandonar', { method: 'POST' }),
      { params: Promise.resolve({ id: 'sala-1' }) }
    );

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Fallo de BD' });
  });

  it('devuelve 200 ok cuando abandona la sala correctamente', async () => {
    abandonarSala.mockResolvedValueOnce({ ok: true });

    const res = await POST(
      new Request('http://localhost/api/salas/s1/abandonar', { method: 'POST' }),
      { params: Promise.resolve({ id: 'sala-1' }) }
    );

    expect(abandonarSala).toHaveBeenCalledWith('sala-1');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});