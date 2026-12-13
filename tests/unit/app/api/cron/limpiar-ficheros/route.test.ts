import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUCKET_FICHEROS } from '@/lib/ficheros/validaciones';

const createAdminClient = vi.fn();
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => createAdminClient(),
}));

import { GET, POST } from '@/app/api/cron/limpiar-ficheros/route';

function crearRequest(auth?: string, method: 'GET' | 'POST' = 'GET') {
  const headers = new Headers();
  if (auth) headers.set('authorization', auth);
  return new Request('http://localhost/api/cron/limpiar-ficheros', { method, headers });
}

function crearMockAdmin(opciones?: {
  select?: { data: { id: string; url: string }[] | null; error: { message: string } | null };
  storageRemove?: { error: { message: string } | null };
  deleteIn?: { error: { message: string } | null };
}) {
  const eq = vi.fn().mockResolvedValue(opciones?.select ?? { data: [], error: null });
  const select = vi.fn(() => ({ eq }));

  const deleteIn = vi.fn().mockResolvedValue(opciones?.deleteIn ?? { error: null });
  const del = vi.fn(() => ({ in: deleteIn }));

  const from = vi.fn(() => ({ select, delete: del }));

  const remove = vi.fn().mockResolvedValue(opciones?.storageRemove ?? { error: null });
  const storageFrom = vi.fn(() => ({ remove }));

  const client = { from, storage: { from: storageFrom } };
  return { client, spies: { from, select, eq, del, deleteIn, storageFrom, remove } };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('CRON_SECRET', 'secreto-super-seguro-de-prueba');
});

afterEach(() => vi.unstubAllEnvs());

describe('/api/cron/limpiar-ficheros', () => {
  it('devuelve 500 si CRON_SECRET no está configurado', async () => {
    vi.stubEnv('CRON_SECRET', '');

    const res = await GET(crearRequest('Bearer algo'));

    expect(res.status).toBe(500);
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it('devuelve 401 si falta la cabecera Authorization o no coincide', async () => {
    const sinHeader = await GET(crearRequest());
    expect(sinHeader.status).toBe(401);

    const longitudDistinta = await GET(crearRequest('Bearer corto'));
    expect(longitudDistinta.status).toBe(401);

    const secretoMalo = await GET(crearRequest('Bearer secreto-super-seguro-de-pruebX'));
    expect(secretoMalo.status).toBe(401);
  });

  it('devuelve 500 si falla la inicialización del cliente admin', async () => {
    createAdminClient.mockImplementationOnce(() => {
      throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY');
    });

    const res = await GET(crearRequest('Bearer secreto-super-seguro-de-prueba'));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Falta SUPABASE_SERVICE_ROLE_KEY' });
  });

  it('devuelve 200 con eliminados: 0 si no hay ficheros huérfanos', async () => {
    const { client, spies } = crearMockAdmin({ select: { data: [], error: null } });
    createAdminClient.mockReturnValueOnce(client);

    const res = await POST(crearRequest('Bearer secreto-super-seguro-de-prueba', 'POST'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, eliminados: 0 });
    expect(spies.eq).toHaveBeenCalledWith('salas.activa', false);
    expect(spies.remove).not.toHaveBeenCalled();
    expect(spies.del).not.toHaveBeenCalled();
  });

  it('borra en lotes de 100 tanto en Storage como en BD', async () => {
    const huerfanos = Array.from({ length: 105 }, (_, i) => ({
      id: `f-${i}`,
      url: `sala-1/${i}.pdf`,
    }));
    const { client, spies } = crearMockAdmin({ select: { data: huerfanos, error: null } });
    createAdminClient.mockReturnValueOnce(client);

    const res = await GET(crearRequest('Bearer secreto-super-seguro-de-prueba'));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, eliminados: 105 });
    expect(spies.storageFrom).toHaveBeenCalledWith(BUCKET_FICHEROS);
    expect(spies.remove).toHaveBeenCalledTimes(2);
    expect(spies.remove.mock.calls[0][0]).toHaveLength(100);
    expect(spies.remove.mock.calls[1][0]).toHaveLength(5);
    expect(spies.deleteIn).toHaveBeenCalledTimes(2);
  });

  it('devuelve 500 si falla el select, Storage o el borrado en BD', async () => {
    const errSelect = crearMockAdmin({
      select: { data: null, error: { message: 'Error select' } },
    });
    createAdminClient.mockReturnValueOnce(errSelect.client);
    expect((await GET(crearRequest('Bearer secreto-super-seguro-de-prueba'))).status).toBe(500);

    const errStorage = crearMockAdmin({
      select: { data: [{ id: 'f-1', url: 's1/a.pdf' }], error: null },
      storageRemove: { error: { message: 'Storage caído' } },
    });
    createAdminClient.mockReturnValueOnce(errStorage.client);
    const resStorage = await GET(crearRequest('Bearer secreto-super-seguro-de-prueba'));
    expect(resStorage.status).toBe(500);
    expect(errStorage.spies.del).not.toHaveBeenCalled();

    const errDelete = crearMockAdmin({
      select: { data: [{ id: 'f-1', url: '' }], error: null },
      deleteIn: { error: { message: 'Error delete' } },
    });
    createAdminClient.mockReturnValueOnce(errDelete.client);
    const resDelete = await GET(crearRequest('Bearer secreto-super-seguro-de-prueba'));
    expect(resDelete.status).toBe(500);
    expect(errDelete.spies.remove).not.toHaveBeenCalled();
  });
});