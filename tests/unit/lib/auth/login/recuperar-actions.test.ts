import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabase = {
  auth: {
    resetPasswordForEmail: vi.fn(),
    verifyOtp: vi.fn(),
    getClaims: vi.fn(),
    updateUser: vi.fn(),
  },
};
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => supabase }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((ruta: string) => {
    throw new Error(`NEXT_REDIRECT:${ruta}`); // redirect de Next lanza una excepción
  }),
}));

import {
  cambiarContrasena,
  solicitarRecuperacion,
  verificarCodigoRecuperacion,
} from '@/lib/auth/login/recuperar-actions';

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('solicitarRecuperacion (paso 1)', () => {
  it('rechaza un correo que no es de la ULL sin llamar a Supabase', async () => {
    const r = await solicitarRecuperacion(formulario({ email: 'ana@gmail.com' }));
    expect(r.error).toMatch(/ULL/);
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
  it('pide el código con el correo en minúsculas', async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    const r = await solicitarRecuperacion(formulario({ email: 'ALU0101530157@ull.edu.es' }));
    expect(r).toEqual({ ok: true });
    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('alu0101530157@ull.edu.es');
  });
  it('traduce el límite de envíos', async () => {
    supabase.auth.resetPasswordForEmail.mockResolvedValue({
      error: { code: 'over_email_send_rate_limit', status: 429, message: 'x' },
    });
    const r = await solicitarRecuperacion(formulario({ email: 'ana@ull.es' }));
    expect(r.error).toMatch(/intentos/);
  });
});

describe('verificarCodigoRecuperacion (paso 2)', () => {
  it('rechaza un código que no es numérico sin llamar a Supabase', async () => {
    const r = await verificarCodigoRecuperacion(formulario({ email: 'ana@ull.es', token: 'abc123' }));
    expect(r.error).toMatch(/números/);
    expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  });
  it('verifica con el tipo recovery', async () => {
    supabase.auth.verifyOtp.mockResolvedValue({ error: null });
    const r = await verificarCodigoRecuperacion(formulario({ email: 'Ana@ull.es', token: '123456' }));
    expect(r).toEqual({ ok: true });
    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ email: 'ana@ull.es', token: '123456', type: 'recovery' });
  });
  it('un código incorrecto da un mensaje claro', async () => {
    supabase.auth.verifyOtp.mockResolvedValue({ error: { code: 'otp_expired', status: 403, message: 'x' } });
    const r = await verificarCodigoRecuperacion(formulario({ email: 'ana@ull.es', token: '000000' }));
    expect(r.error).toMatch(/incorrecto o caducado/);
  });
});

describe('cambiarContrasena (paso 3)', () => {
  const buena = { password: 'NuevaClave123', confirmacion: 'NuevaClave123' };

  it('no llama a Supabase si la contraseña no vale', async () => {
    expect((await cambiarContrasena(formulario({ password: 'corta', confirmacion: 'corta' }))).error).toMatch(/8 caracteres/);
    expect((await cambiarContrasena(formulario({ password: 'NuevaClave123', confirmacion: 'otra' }))).error).toMatch(/no coinciden/);
    expect(supabase.auth.getClaims).not.toHaveBeenCalled();
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
  });
  it('sin la sesión del paso 2, no cambia nada', async () => {
    supabase.auth.getClaims.mockResolvedValue({ data: null });
    const r = await cambiarContrasena(formulario(buena));
    expect(r.error).toMatch(/caducado/);
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
  });
  it('con sesión, guarda la contraseña y redirige a la página principal', async () => {
    supabase.auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } });
    supabase.auth.updateUser.mockResolvedValue({ error: null });
    await expect(cambiarContrasena(formulario(buena))).rejects.toThrow('NEXT_REDIRECT:/');
    expect(supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'NuevaClave123' });
  });
  it('si es igual a la anterior, lo dice y no redirige', async () => {
    supabase.auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } });
    supabase.auth.updateUser.mockResolvedValue({ error: { code: 'same_password', status: 422, message: 'x' } });
    const r = await cambiarContrasena(formulario(buena));
    expect(r.error).toMatch(/distinta/);
  });
});
