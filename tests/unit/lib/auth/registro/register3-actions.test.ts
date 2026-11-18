import { beforeEach, describe, expect, it, vi } from 'vitest';

const eq = vi.fn();
const update = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ update }));
const supabase = { auth: { getUser: vi.fn() }, from };
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => supabase }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((ruta: string) => {
    throw new Error(`NEXT_REDIRECT:${ruta}`); // redirect de Next lanza una excepción
  }),
}));

import { guardarGrado } from '@/lib/auth/registro/register3-actions';

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};
const valido = { grado_id: '4', curso: '2' };

beforeEach(() => {
  vi.clearAllMocks();
});

describe('guardarGrado (paso 3)', () => {
  it('sin grado o sin curso válidos no llama a Supabase', async () => {
    const msg = 'Selecciona un grado y un curso para continuar.';
    expect(await guardarGrado(formulario({ curso: '2' }))).toEqual({ error: msg });
    expect(await guardarGrado(formulario({ grado_id: '4' }))).toEqual({ error: msg });
    expect(await guardarGrado(formulario({ grado_id: 'abc', curso: '2' }))).toEqual({ error: msg });
    expect(supabase.auth.getUser).not.toHaveBeenCalled();
  });
  it('sin sesión activa (usuario nulo) devuelve error y no actualiza nada', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    const r = await guardarGrado(formulario(valido));
    expect(r.error).toMatch(/No hay sesión activa/);
    expect(from).not.toHaveBeenCalled();
  });
  it('si getUser falla devuelve error de sesión', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: { message: 'jwt' } });
    const r = await guardarGrado(formulario(valido));
    expect(r.error).toMatch(/No hay sesión activa/);
    expect(from).not.toHaveBeenCalled();
  });
  it('si la actualización falla, devuelve error y no redirige', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    eq.mockResolvedValue({ error: { message: 'rls' } });
    const r = await guardarGrado(formulario(valido));
    expect(r.error).toMatch(/No se pudo guardar el grado/);
  });
  it('guarda grado y curso en el perfil del usuario y redirige a la página principal', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    eq.mockResolvedValue({ error: null });
    await expect(guardarGrado(formulario(valido))).rejects.toThrow('NEXT_REDIRECT:/');
    expect(from).toHaveBeenCalledWith('perfiles');
    expect(update).toHaveBeenCalledWith({ grado_id: 4, curso: 2 });
    expect(eq).toHaveBeenCalledWith('id', 'u1');
  });
});
