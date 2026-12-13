import { beforeEach, describe, expect, it, vi } from 'vitest';

const getClaims = vi.fn();
const insert = vi.fn();
const maybeSingle = vi.fn();
const supabase = {
  auth: { getClaims },
  from: vi.fn((tabla: string) =>
    tabla === 'perfiles'
      ? { select: () => ({ eq: () => ({ maybeSingle }) }) }
      : { insert },
  ),
};
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => supabase }));
const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

import { solicitarSerProfesor } from '@/lib/auth/registro/solicitud-profesor-actions';

const conSesion = () => getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('solicitarSerProfesor', () => {
  it('sin sesión no hace nada', async () => {
    getClaims.mockResolvedValue({ data: null });
    const r = await solicitarSerProfesor();
    expect(r.error).toMatch(/Inicia sesión/);
    expect(insert).not.toHaveBeenCalled();
  });
  it('un alumno crea su solicitud, con el id sacado del JWT', async () => {
    conSesion();
    maybeSingle.mockResolvedValue({ data: { rol: 'alumno' } });
    insert.mockResolvedValue({ error: null });
    expect(await solicitarSerProfesor()).toEqual({ ok: true, aviso: undefined });
    expect(insert).toHaveBeenCalledWith({ user_id: 'u1' });
    expect(revalidatePath).toHaveBeenCalledWith('/profile');
  });
  it('quien ya es profesor o administrador no puede pedirlo otra vez', async () => {
    conSesion();
    for (const rol of ['profesor', 'admin']) {
      maybeSingle.mockResolvedValue({ data: { rol } });
      expect((await solicitarSerProfesor()).error).toMatch(/ya tiene el rol/);
    }
    expect(insert).not.toHaveBeenCalled();
  });
  it('si ya tenía una pendiente, lo dice sin dar error', async () => {
    conSesion();
    maybeSingle.mockResolvedValue({ data: { rol: 'alumno' } });
    insert.mockResolvedValue({ error: { code: '23505', message: 'dup' } });
    const r = await solicitarSerProfesor();
    expect(r.ok).toBe(true);
    expect(r.aviso).toMatch(/Ya tenías una solicitud pendiente/);
  });
  it('si la base de datos falla, devuelve el error', async () => {
    conSesion();
    maybeSingle.mockResolvedValue({ data: { rol: 'alumno' } });
    insert.mockResolvedValue({ error: { code: 'XX000', message: 'interno' } });
    const r = await solicitarSerProfesor();
    expect(r.error).toMatch(/No se pudo registrar/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
