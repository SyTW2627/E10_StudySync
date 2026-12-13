import { beforeEach, describe, expect, it, vi } from 'vitest';

const list = vi.fn();
const remove = vi.fn();
const maybeSingle = vi.fn();
const deleteEq = vi.fn();
const fromTabla = vi.fn();
const createAdminClient = vi.fn();

function adminMock() {
  return {
    storage: { from: vi.fn(() => ({ list, remove })) },
    from: (tabla: string) => {
      fromTabla(tabla);
      return {
        select: () => ({ eq: () => ({ maybeSingle }) }),
        delete: () => ({ eq: deleteEq }),
      };
    },
  };
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => createAdminClient(),
}));

import {
  limpiarFicherosSalaEliminada,
  limpiarFicherosSiSalaDesactivada,
} from '@/lib/ficheros/limpieza-servidor';

const SALA = '123e4567-e89b-12d3-a456-426614174000';

beforeEach(() => {
  vi.clearAllMocks();
  createAdminClient.mockImplementation(adminMock);
  list.mockResolvedValue({ data: [], error: null });
  remove.mockResolvedValue({ error: null });
  maybeSingle.mockResolvedValue({ data: { activa: false }, error: null });
  deleteEq.mockResolvedValue({ error: null });
});

describe('limpiarFicherosSiSalaDesactivada', () => {
  it('no toca nada si la sala sigue activa', async () => {
    maybeSingle.mockResolvedValueOnce({ data: { activa: true }, error: null });
    expect(await limpiarFicherosSiSalaDesactivada(SALA)).toEqual({ eliminados: 0 });
    expect(list).not.toHaveBeenCalled();
    expect(deleteEq).not.toHaveBeenCalled();
  });

  it('vacía la carpeta de la sala y borra sus filas si quedó desactivada', async () => {
    list.mockResolvedValueOnce({ data: [{ name: 'a.pdf' }, { name: 'b.png' }], error: null });

    expect(await limpiarFicherosSiSalaDesactivada(SALA)).toEqual({ eliminados: 2 });

    expect(list).toHaveBeenCalledWith(SALA, { limit: 1000 });
    expect(remove).toHaveBeenCalledWith([`${SALA}/a.pdf`, `${SALA}/b.png`]);
    expect(fromTabla).toHaveBeenCalledWith('ficheros');
    expect(deleteEq).toHaveBeenCalledWith('sala_id', SALA);
  });

  it('borra por páginas hasta vaciar la carpeta', async () => {
    const pagina = Array.from({ length: 1000 }, (_, i) => ({ name: `f${i}` }));
    list
      .mockResolvedValueOnce({ data: pagina, error: null })
      .mockResolvedValueOnce({ data: [], error: null });

    expect(await limpiarFicherosSiSalaDesactivada(SALA)).toEqual({ eliminados: 1000 });
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('trata como desactivada una sala que ya no existe', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await limpiarFicherosSiSalaDesactivada(SALA);
    expect(list).toHaveBeenCalled();
  });

  it('devuelve el error si falla la lectura de la sala', async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'BD caída' } });
    expect(await limpiarFicherosSiSalaDesactivada(SALA)).toEqual({
      eliminados: 0,
      error: 'BD caída',
    });
  });

  it('devuelve el error si falla el listado o el borrado en Storage, sin tocar las filas', async () => {
    list.mockResolvedValueOnce({ data: null, error: { message: 'sin listado' } });
    expect((await limpiarFicherosSiSalaDesactivada(SALA)).error).toBe('sin listado');

    list.mockResolvedValueOnce({ data: [{ name: 'a' }], error: null });
    remove.mockResolvedValueOnce({ error: { message: 'sin borrado' } });
    expect((await limpiarFicherosSiSalaDesactivada(SALA)).error).toBe('sin borrado');

    expect(deleteEq).not.toHaveBeenCalled();
  });

  it('devuelve el error si falla el borrado de las filas', async () => {
    deleteEq.mockResolvedValueOnce({ error: { message: 'filas' } });
    expect(await limpiarFicherosSiSalaDesactivada(SALA)).toEqual({
      eliminados: 0,
      error: 'filas',
    });
  });

  it('devuelve el error si falta la clave de servicio', async () => {
    createAdminClient.mockImplementationOnce(() => {
      throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY');
    });
    expect(await limpiarFicherosSiSalaDesactivada(SALA)).toEqual({
      eliminados: 0,
      error: 'Falta SUPABASE_SERVICE_ROLE_KEY',
    });

    createAdminClient.mockImplementationOnce(() => {
      throw 'raro';
    });
    expect((await limpiarFicherosSiSalaDesactivada(SALA)).error).toBe(
      'Falta la configuración de Supabase'
    );
  });
});

describe('limpiarFicherosSalaEliminada', () => {
  it('vacía la carpeta de Storage de la sala borrada', async () => {
    list.mockResolvedValueOnce({ data: [{ name: 'x.pdf' }], error: null });
    expect(await limpiarFicherosSalaEliminada(SALA)).toEqual({ eliminados: 1 });
    expect(remove).toHaveBeenCalledWith([`${SALA}/x.pdf`]);
    expect(fromTabla).not.toHaveBeenCalled();
  });

  it('devuelve el error si falta la clave de servicio', async () => {
    createAdminClient.mockImplementationOnce(() => {
      throw new Error('sin clave');
    });
    expect(await limpiarFicherosSalaEliminada(SALA)).toEqual({ eliminados: 0, error: 'sin clave' });
  });
});
