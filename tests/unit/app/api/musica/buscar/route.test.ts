import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getClaims = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getClaims } }),
}));

const buscarCanciones = vi.fn();
vi.mock('@/lib/musica/jamendo', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/musica/jamendo')>();
  return { ...real, buscarCanciones: (...a: unknown[]) => buscarCanciones(...a) };
});

import { GET } from '@/app/api/musica/buscar/route';
import { ErrorJamendo } from '@/lib/musica/jamendo';

const pedir = (query = '') => GET(new NextRequest(`http://localhost:3000/api/musica/buscar${query}`));

const cancion = {
  id: '1',
  titulo: 'Lluvia',
  artista: 'Ana',
  duracion: 100,
  portada: null,
  audio: 'https://a/1.mp3',
  enlace: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('JAMENDO_CLIENT_ID', 'clave-test');
  getClaims.mockResolvedValue({ data: { claims: { sub: 'u-1' } } });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('GET /api/musica/buscar', () => {
  it('sin sesión -> 401 y no llama a Jamendo', async () => {
    getClaims.mockResolvedValue({ data: null });
    const res = await pedir('?q=jazz');
    expect(res.status).toBe(401);
    expect(buscarCanciones).not.toHaveBeenCalled();
  });

  it('búsqueda demasiado larga -> 400 con el mensaje', async () => {
    const res = await pedir(`?q=${'a'.repeat(101)}`);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/100/);
  });

  it('sin JAMENDO_CLIENT_ID -> 503', async () => {
    vi.stubEnv('JAMENDO_CLIENT_ID', '');
    const res = await pedir('?q=jazz');
    expect(res.status).toBe(503);
    expect(buscarCanciones).not.toHaveBeenCalled();
  });

  it('devuelve las canciones de la búsqueda', async () => {
    buscarCanciones.mockResolvedValue([cancion]);
    const res = await pedir('?q=%20lluvia%20');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ canciones: [cancion] });
    expect(buscarCanciones).toHaveBeenCalledWith('clave-test', 'lluvia');
  });

  it('sin q pide las sugerencias por defecto', async () => {
    buscarCanciones.mockResolvedValue([]);
    await pedir();
    expect(buscarCanciones).toHaveBeenCalledWith('clave-test', undefined);
  });

  it('si Jamendo falla -> 502 sin filtrar el detalle', async () => {
    buscarCanciones.mockRejectedValue(new ErrorJamendo('Invalid client_id'));
    const res = await pedir('?q=x');
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe('El servicio de música no responde');
  });

  it('un error inesperado también da 502', async () => {
    buscarCanciones.mockRejectedValue('raro');
    const res = await pedir('?q=x');
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe('Error inesperado');
  });
});
