import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ rpc }) }));
const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

import { crearSala } from '@/lib/rooms/create-room-actions';

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};
const publica = { asignaturaId: '3', nombre: 'Álgebra', limiteUsuarios: '10' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('crearSala', () => {
  it('no llama a la base de datos si el formulario no es válido, y dice qué campo falla', async () => {
    const r = await crearSala(formulario({ ...publica, nombre: 'ab' }));
    expect(r.error).toMatch(/al menos 3/);
    expect(r.campo).toBe('nombre');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('crea una sala pública y devuelve su id, con los nombres de parámetros de la función', async () => {
    rpc.mockResolvedValue({ data: 'sala-123', error: null });
    const r = await crearSala(formulario(publica));
    expect(r).toEqual({ ok: true, id: 'sala-123' });
    expect(rpc).toHaveBeenCalledWith('crear_sala', {
      p_nombre: 'Álgebra',
      p_descripcion: '',
      p_asignatura_id: 3,
      p_tipo: 'publica',
      p_limite_usuarios: 10,
      p_password: undefined,
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('sin descripción envía una cadena vacía (la función la exige) y con ella, recortada', async () => {
    rpc.mockResolvedValue({ data: 'sala-1', error: null });
    await crearSala(formulario({ ...publica, descripcion: '  Repaso  ' }));
    expect(rpc.mock.calls[0][1].p_descripcion).toBe('Repaso');
  });

  it('en una sala pública NO envía la contraseña aunque el formulario la traiga', async () => {
    rpc.mockResolvedValue({ data: 'sala-1', error: null });
    await crearSala(formulario({ ...publica, tipo: 'publica', password: 'secreta' }));
    expect(rpc.mock.calls[0][1].p_password).toBeUndefined();
  });

  it('en una privada envía la contraseña', async () => {
    rpc.mockResolvedValue({ data: 'sala-2', error: null });
    await crearSala(formulario({ ...publica, tipo: 'privada', password: 'clave1234' }));
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_tipo: 'privada', p_password: 'clave1234' });
  });

  it('una privada sin contraseña se rechaza antes de llegar a la base de datos', async () => {
    const r = await crearSala(formulario({ ...publica, tipo: 'privada' }));
    expect(r.campo).toBe('password');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('traduce los errores de la función por su código', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'SL000', message: 'No autenticado' } });
    expect((await crearSala(formulario(publica))).error).toMatch(/Inicia sesión/);

    rpc.mockResolvedValue({ data: null, error: { code: 'SL005', message: 'El límite de participantes va de 2 a 50' } });
    expect((await crearSala(formulario(publica))).error).toBe('El límite de participantes va de 2 a 50');

    rpc.mockResolvedValue({ data: null, error: { code: 'SL006', message: 'x' } });
    const r = await crearSala(formulario(publica));
    expect(r.campo).toBe('asignaturaId');
  });

  it('un error desconocido da un mensaje general y no filtra el detalle', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'XX000', message: 'detalle interno de la base de datos' } });
    const r = await crearSala(formulario(publica));
    expect(r.error).toBe('No se pudo crear la sala. Inténtalo de nuevo.');
    expect(r.error).not.toMatch(/interno/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('trata el nombre ausente como cadena vacía y lo rechaza por corto', async () => {
    const r = await crearSala(formulario({ asignaturaId: '3', limiteUsuarios: '10' }));
    expect(r.error).toMatch(/al menos 3/);
    expect(r.campo).toBe('nombre');
    expect(rpc).not.toHaveBeenCalled();
  });
});
