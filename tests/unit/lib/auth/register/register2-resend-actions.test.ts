import { beforeEach, describe, expect, it, vi } from 'vitest';

const resend = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { resend } }),
}));

import { reenviarCodigo } from '@/lib/auth/registro/register2-actions';

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('reenviarCodigo', () => {
  it('rechaza un correo que no es de la ULL (o ausente) sin llamar a Supabase', async () => {
    expect(await reenviarCodigo(formulario({ email: 'ana@gmail.com' }))).toEqual({
      error: 'Usa tu correo de la ULL.',
    });
    expect(await reenviarCodigo(formulario({}))).toEqual({ error: 'Usa tu correo de la ULL.' });
    expect(resend).not.toHaveBeenCalled();
  });
  it('reenvía el código de registro con el correo en minúsculas', async () => {
    resend.mockResolvedValue({ error: null });
    expect(await reenviarCodigo(formulario({ email: ' ANA@ull.es ' }))).toEqual({ ok: true });
    expect(resend).toHaveBeenCalledWith({ type: 'signup', email: 'ana@ull.es' });
  });
  it('traduce el límite de envíos', async () => {
    resend.mockResolvedValue({ error: { code: 'over_email_send_rate_limit', status: 429 } });
    const r = await reenviarCodigo(formulario({ email: 'ana@ull.es' }));
    expect(r.error).toMatch(/Demasiados intentos/);
    expect(r.ok).toBeUndefined();
  });
  it('un fallo 500 sin código da el mensaje de fallo del servidor', async () => {
    resend.mockResolvedValue({ error: { status: 500 } });
    const r = await reenviarCodigo(formulario({ email: 'ana@ull.es' }));
    expect(r.error).toMatch(/No hemos podido completar el registro/);
  });
});
