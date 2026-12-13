import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabase = { auth: { signUp: vi.fn() } };
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => supabase }));

import { registrar } from '@/lib/auth/registro/register1-actions';

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};
const valido = { nombre: 'Ana', email: 'Ana@ULL.edu.es', password: 'Clave1234' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('registrar (paso 1)', () => {
  it('rechaza un nombre demasiado corto o ausente sin llamar a Supabase', async () => {
    expect((await registrar(formulario({ ...valido, nombre: ' A ' }))).error).toBe('Escribe tu nombre.');
    expect((await registrar(formulario({ email: valido.email, password: valido.password }))).error).toBe(
      'Escribe tu nombre.',
    );
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });
  it('rechaza un correo que no es de la ULL', async () => {
    const r = await registrar(formulario({ ...valido, email: 'ana@gmail.com' }));
    expect(r.error).toBe('Usa tu correo de la ULL.');
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });
  it('rechaza una contraseña de menos de 8 caracteres (o ausente)', async () => {
    expect((await registrar(formulario({ ...valido, password: '1234567' }))).error).toMatch(/8 caracteres/);
    expect((await registrar(formulario({ nombre: valido.nombre, email: valido.email }))).error).toMatch(
      /8 caracteres/,
    );
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });
  it('crea la cuenta con el correo en minúsculas y el nombre en los metadatos', async () => {
    supabase.auth.signUp.mockResolvedValue({ error: null });
    const r = await registrar(formulario(valido));
    expect(r).toEqual({ ok: true });
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'ana@ull.edu.es',
      password: 'Clave1234',
      options: { data: { nombre: 'Ana' } },
    });
  });
  it('traduce el error de Supabase y lo registra en el servidor', async () => {
    supabase.auth.signUp.mockResolvedValue({
      error: { code: 'weak_password', status: 422, message: 'débil' },
    });
    const r = await registrar(formulario(valido));
    expect(r).toEqual({ error: 'La contraseña es demasiado débil.' });
    expect(console.error).toHaveBeenCalledWith('[registrar] signUp falló:', 'weak_password', 422, 'débil');
  });
});
