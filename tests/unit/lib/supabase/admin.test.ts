import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const createClientMock = vi.fn<(url: unknown, key: unknown, options: unknown) => { __esAdmin: boolean }>(
  () => ({ __esAdmin: true })
);
vi.mock('@supabase/supabase-js', () => ({
  createClient: (url: unknown, key: unknown, options: unknown) =>
    createClientMock(url, key, options),
}));

import { createAdminClient } from '@/lib/supabase/admin';

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe('createAdminClient', () => {
  it('lanza error si falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key');
    expect(() => createAdminClient()).toThrow('SUPABASE_SERVICE_ROLE_KEY');

    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    expect(() => createAdminClient()).toThrow('SUPABASE_SERVICE_ROLE_KEY');
  });

  it('instancia el cliente con service role y sin persistencia de sesión', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key-secreta');

    const cliente = createAdminClient();

    expect(createClientMock).toHaveBeenCalledWith(
      'https://demo.supabase.co',
      'service-key-secreta',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
    expect(cliente).toEqual({ __esAdmin: true });
  });
});