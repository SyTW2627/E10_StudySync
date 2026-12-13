import { beforeEach, describe, expect, it, vi } from 'vitest';

const verifyOtp = vi.fn();
const insert = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { verifyOtp }, from: () => ({ insert }) }),
}));

import { verificarCodigo } from '@/lib/auth/registro/register2-actions';

const form = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};
const base = { email: 'ana@ull.edu.es', token: '123456' };
const verificado = () => verifyOtp.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('verificarCodigo y la solicitud de profesor', () => {
  it('un código que no es numérico se rechaza sin llamar a Supabase', async () => {
    expect((await verificarCodigo(form({ ...base, token: 'abc' }))).error).toMatch(/números/);
    expect(verifyOtp).not.toHaveBeenCalled();
  });
  it('un código incorrecto da error y NO crea ninguna solicitud', async () => {
    verifyOtp.mockResolvedValue({ data: { user: null }, error: { code: 'otp_expired' } });
    const r = await verificarCodigo(form({ ...base, solicitaProfesor: 'si' }));
    expect(r.error).toMatch(/incorrecto o caducado/);
    expect(insert).not.toHaveBeenCalled();
  });
  it('sin marcar la casilla, verifica y no crea ninguna solicitud', async () => {
    verificado();
    expect(await verificarCodigo(form({ ...base, solicitaProfesor: 'no' }))).toEqual({ ok: true });
    expect(await verificarCodigo(form(base))).toEqual({ ok: true }); // campo ausente
    expect(insert).not.toHaveBeenCalled();
  });
  it('con la casilla marcada, crea la solicitud DESPUÉS de verificar, a nombre del usuario verificado', async () => {
    verificado();
    insert.mockResolvedValue({ error: null });
    expect(await verificarCodigo(form({ ...base, solicitaProfesor: 'si' }))).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith({ user_id: 'u1' });
  });
  it('si ya había una pendiente, el registro sigue sin aviso', async () => {
    verificado();
    insert.mockResolvedValue({ error: { code: '23505', message: 'dup' } });
    expect(await verificarCodigo(form({ ...base, solicitaProfesor: 'si' }))).toEqual({ ok: true });
  });
  it('si la solicitud falla, el registro NO se bloquea: devuelve ok con un aviso', async () => {
    verificado();
    insert.mockResolvedValue({ error: { code: 'XX000', message: 'interno' } });
    const r = await verificarCodigo(form({ ...base, solicitaProfesor: 'si' }));
    expect(r.ok).toBe(true);
    expect(r.error).toBeUndefined();
    expect(r.aviso).toMatch(/no hemos podido registrar tu solicitud de profesor/);
  });
});
