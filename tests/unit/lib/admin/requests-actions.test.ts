import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRpc = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    rpc: (...args: unknown[]) => mockRpc(...args),
  }),
}));

import { aprobarSolicitud, rechazarSolicitud } from '@/lib/admin/requests-actions';

beforeEach(() => {
  mockRpc.mockReset();
  mockRevalidatePath.mockReset();
  mockRpc.mockResolvedValue({ error: null });
});

describe('aprobarSolicitud', () => {
  it('llama a aprobar_solicitud_profesor solo con el id de la solicitud', async () => {
    expect(await aprobarSolicitud('sol-1')).toEqual({ error: null });
    expect(mockRpc).toHaveBeenCalledWith('aprobar_solicitud_profesor', {
      p_solicitud_id: 'sol-1',
    });
  });

  it('llama a revalidatePath("/admin") si todo va bien', async () => {
    await aprobarSolicitud('sol-1');
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin');
  });

  it.each([
    ['SL000', 'No autenticado'],
    ['SL007', 'Sin permisos'],
    ['SL004', 'La solicitud no existe o ya está revisada'],
  ])('traduce el código %s a un mensaje para el usuario', async (code, mensaje) => {
    mockRpc.mockResolvedValueOnce({ error: { code, message: 'interno' } });
    expect(await aprobarSolicitud('sol-1')).toEqual({ error: mensaje });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it('no filtra el mensaje interno de la base de datos', async () => {
    mockRpc.mockResolvedValueOnce({ error: { code: 'XX000', message: 'detalle interno' } });
    expect(await aprobarSolicitud('sol-1')).toEqual({
      error: 'No se pudo revisar la solicitud. Inténtalo de nuevo.',
    });
  });

  it('usa el mensaje genérico si el error no trae código', async () => {
    mockRpc.mockResolvedValueOnce({ error: { message: 'sin código' } });
    expect((await aprobarSolicitud('sol-1')).error).toBe(
      'No se pudo revisar la solicitud. Inténtalo de nuevo.',
    );
  });
});

describe('rechazarSolicitud', () => {
  it('llama a rechazar_solicitud_profesor con el id de la solicitud', async () => {
    expect(await rechazarSolicitud('sol-2')).toEqual({ error: null });
    expect(mockRpc).toHaveBeenCalledWith('rechazar_solicitud_profesor', {
      p_solicitud_id: 'sol-2',
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin');
  });

  it('devuelve el error y no revalida si la función falla', async () => {
    mockRpc.mockResolvedValueOnce({ error: { code: 'SL007', message: 'interno' } });
    expect(await rechazarSolicitud('sol-2')).toEqual({ error: 'Sin permisos' });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });
});
