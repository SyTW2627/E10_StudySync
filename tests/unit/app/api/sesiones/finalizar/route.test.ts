import { beforeEach, describe, expect, it, vi } from 'vitest';

const finalizarSesionSala = vi.fn();
vi.mock('@/lib/salas/sesiones-actions', () => ({
  finalizarSesionSala: (...a: unknown[]) => finalizarSesionSala(...a),
}));

import { POST } from '@/app/api/sesiones/[id]/finalizar/route';

const peticion = () => new Request('http://localhost/api/sesiones/ses-1/finalizar', { method: 'POST' });

beforeEach(() => vi.clearAllMocks());

describe('POST /api/sesiones/[id]/finalizar', () => {
  it('devuelve 400 si falta la sesión', async () => {
    const res = await POST(peticion(), { params: Promise.resolve({ id: '' }) });
    expect(res.status).toBe(400);
    expect(finalizarSesionSala).not.toHaveBeenCalled();
  });

  it('cierra la sesión indicada', async () => {
    finalizarSesionSala.mockResolvedValueOnce({ data: { minutos: 12 } });
    const res = await POST(peticion(), { params: Promise.resolve({ id: 'ses-1' }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(finalizarSesionSala).toHaveBeenCalledWith('ses-1');
  });

  it('devuelve 400 sin filtrar el detalle si la base de datos falla', async () => {
    finalizarSesionSala.mockResolvedValueOnce({ error: 'Sesión no encontrada' });
    const res = await POST(peticion(), { params: Promise.resolve({ id: 'ses-1' }) });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'No se pudo cerrar la sesión' });
  });
});
