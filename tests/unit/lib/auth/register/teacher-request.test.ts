import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearSolicitudProfesor } from '@/lib/auth/registro/solicitud-profesor';

const insert = vi.fn();
const from = vi.fn(() => ({ insert }));
const supabase = { from } as never;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('crearSolicitudProfesor', () => {
  it('inserta SOLO el user_id: el estado nace pendiente por defecto y no se puede pedir otro', async () => {
    insert.mockResolvedValue({ error: null });
    const r = await crearSolicitudProfesor(supabase, 'u1');
    expect(r).toEqual({ ok: true, yaExistia: false });
    expect(from).toHaveBeenCalledWith('solicitudes_profesor');
    expect(insert).toHaveBeenCalledWith({ user_id: 'u1' });
  });
  it('si ya hay una pendiente (índice único, 23505) no es un error: ya existía', async () => {
    insert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
    expect(await crearSolicitudProfesor(supabase, 'u1')).toEqual({ ok: true, yaExistia: true });
  });
  it('cualquier otro error da un mensaje general sin filtrar el detalle', async () => {
    insert.mockResolvedValue({ error: { code: '42501', message: 'detalle interno' } });
    const r = await crearSolicitudProfesor(supabase, 'u1');
    expect(r).toEqual({ ok: false, mensaje: 'No se pudo registrar tu solicitud de profesor.' });
  });
});
