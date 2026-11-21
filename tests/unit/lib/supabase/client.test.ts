import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createBrowserClient } = vi.hoisted(() => ({ createBrowserClient: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createBrowserClient }));

import { createClient } from '@/lib/supabase/client';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'clave-publica');
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('createClient (navegador)', () => {
  it('crea el cliente del navegador con la URL y la clave públicas del entorno', () => {
    const cliente = { auth: {} };
    createBrowserClient.mockReturnValue(cliente);
    expect(createClient()).toBe(cliente);
    expect(createBrowserClient).toHaveBeenCalledWith('https://demo.supabase.co', 'clave-publica');
  });
});
