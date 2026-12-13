import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabase = {
  auth: {
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
  },
};
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => supabase }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((ruta: string) => {
    throw new Error(`NEXT_REDIRECT:${ruta}`); // redirect de Next lanza una excepción
  }),
}));

import { cerrarSesion, iniciarSesion } from '@/lib/auth/login/session-actions';

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('iniciarSesion', () => {
  it('sin correo o sin contraseña no llama a Supabase', async () => {
    expect((await iniciarSesion(formulario({ password: 'x' }))).error).toMatch(/correo y tu contraseña/);
    expect((await iniciarSesion(formulario({ email: 'ana@ull.es' }))).error).toMatch(/correo y tu contraseña/);
    expect((await iniciarSesion(formulario({}))).error).toMatch(/correo y tu contraseña/);
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });
  it('con credenciales correctas redirige a la página principal con el correo en minúsculas', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(
      iniciarSesion(formulario({ email: '  ANA@ULL.es ', password: 'Clave1234' })),
    ).rejects.toThrow('NEXT_REDIRECT:/');
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'ana@ull.es',
      password: 'Clave1234',
    });
  });
  it('credenciales inválidas: mensaje genérico y sin registrar en consola', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      error: { code: 'invalid_credentials', status: 400, message: 'x' },
    });
    const r = await iniciarSesion(formulario({ email: 'ana@ull.es', password: 'mala' }));
    expect(r.error).toBe('Correo o contraseña incorrectos.');
    expect(console.error).not.toHaveBeenCalled();
  });
  it('correo sin confirmar: pide el código y no registra en consola', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      error: { code: 'email_not_confirmed', status: 400, message: 'x' },
    });
    const r = await iniciarSesion(formulario({ email: 'ana@ull.es', password: 'Clave1234' }));
    expect(r.error).toMatch(/confirma tu correo/);
    expect(console.error).not.toHaveBeenCalled();
  });
  it('un fallo inesperado se registra en el servidor y el usuario ve un mensaje general', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      error: { code: 'unexpected_failure', status: 500, message: 'boom' },
    });
    const r = await iniciarSesion(formulario({ email: 'ana@ull.es', password: 'Clave1234' }));
    expect(r.error).toMatch(/No hemos podido iniciar sesión/);
    expect(console.error).toHaveBeenCalledWith('[iniciarSesion] falló:', 'unexpected_failure', 500, 'boom');
  });
});

describe('cerrarSesion', () => {
  it('invalida la sesión y redirige a /login', async () => {
    supabase.auth.signOut.mockResolvedValue({ error: null });
    await expect(cerrarSesion()).rejects.toThrow('NEXT_REDIRECT:/login');
    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
