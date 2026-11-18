import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createServerClient, cookieStore } = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  cookieStore: { getAll: vi.fn(), set: vi.fn() },
}));
vi.mock('@supabase/ssr', () => ({ createServerClient }));
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => cookieStore) }));

import { createClient } from '@/lib/supabase/server';

type OpcionesCookies = {
  cookies: {
    getAll: () => unknown;
    setAll: (c: { name: string; value: string; options?: object }[]) => void;
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.set.mockReset();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'clave-publica');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function opciones(): Promise<OpcionesCookies> {
  await createClient();
  return createServerClient.mock.calls[0][2] as OpcionesCookies;
}

describe('createClient (servidor)', () => {
  it('crea el cliente del servidor con la URL y la clave del entorno', async () => {
    const cliente = { auth: {} };
    createServerClient.mockReturnValue(cliente);
    expect(await createClient()).toBe(cliente);
    expect(createServerClient).toHaveBeenCalledWith(
      'https://demo.supabase.co',
      'clave-publica',
      expect.objectContaining({ cookies: expect.any(Object) }),
    );
  });
  it('getAll lee las cookies de la petición', async () => {
    const lista = [{ name: 'sb', value: '1' }];
    cookieStore.getAll.mockReturnValue(lista);
    expect((await opciones()).cookies.getAll()).toBe(lista);
  });
  it('setAll escribe cada cookie con sus opciones', async () => {
    const o = await opciones();
    o.cookies.setAll([
      { name: 'a', value: '1', options: { path: '/' } },
      { name: 'b', value: '2', options: { httpOnly: true } },
    ]);
    expect(cookieStore.set).toHaveBeenCalledTimes(2);
    expect(cookieStore.set).toHaveBeenNthCalledWith(1, 'a', '1', { path: '/' });
    expect(cookieStore.set).toHaveBeenNthCalledWith(2, 'b', '2', { httpOnly: true });
  });
  it('setAll no falla si no se pueden escribir cookies (Server Component)', async () => {
    cookieStore.set.mockImplementation(() => {
      throw new Error('Cookies can only be modified in a Server Action');
    });
    const o = await opciones();
    expect(() => o.cookies.setAll([{ name: 'a', value: '1' }])).not.toThrow();
  });
});
