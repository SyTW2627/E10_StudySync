import { beforeEach, describe, expect, it, vi } from 'vitest';

// Cadena de Supabase: from(...).update(...)/delete().eq(...).select('id')
const select = vi.fn();
const eq = vi.fn(() => ({ select }));
const update = vi.fn(() => ({ eq }));
const del = vi.fn(() => ({ eq }));
const from = vi.fn(() => ({ update, delete: del }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from }) }));
const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
const limpiarFicherosSalaEliminada = vi.fn();
vi.mock('@/lib/ficheros/limpieza-servidor', () => ({
  limpiarFicherosSalaEliminada: (...a: unknown[]) => limpiarFicherosSalaEliminada(...a),
}));

import { editarSala, eliminarSala } from '@/lib/salas/edit-delete-room-actions';

const UUID = '123e4567-e89b-12d3-a456-426614174000';
const SIN_PERMISO = 'No tienes permiso para esto, o la sala ya no existe.';
const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};
const edicion = { salaId: UUID, nombre: 'Álgebra', limiteUsuarios: '10' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  limpiarFicherosSalaEliminada.mockResolvedValue({ eliminados: 0 });
});

describe('editarSala (SCRUM-55)', () => {
  it('no llama a la base de datos si el formulario no es válido, y dice qué campo falla', async () => {
    const r = await editarSala(formulario({ ...edicion, nombre: 'ab' }));
    expect(r).toEqual({ error: 'El nombre necesita al menos 3 caracteres.', campo: 'nombre' });
    expect(from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un id de sala no válido se rechaza con el campo salaId', async () => {
    const r = await editarSala(formulario({ ...edicion, salaId: 'no-es-uuid' }));
    expect(r).toEqual({ error: 'La sala no es válida.', campo: 'salaId' });
    expect(from).not.toHaveBeenCalled();
  });

  it('actualiza nombre, descripción y límite de la sala indicada y revalida las rutas', async () => {
    select.mockResolvedValue({ data: [{ id: UUID }], error: null });
    const r = await editarSala(formulario({ ...edicion, descripcion: '  Repaso  ' }));
    expect(r).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith('salas');
    expect(update).toHaveBeenCalledWith({ nombre: 'Álgebra', descripcion: 'Repaso', limite_usuarios: 10 });
    expect(eq).toHaveBeenCalledWith('id', UUID);
    expect(select).toHaveBeenCalledWith('id');
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenCalledWith(`/salas/${UUID}`);
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('sin descripción envía null', async () => {
    select.mockResolvedValue({ data: [{ id: UUID }], error: null });
    await editarSala(formulario(edicion));
    expect(update).toHaveBeenCalledWith({ nombre: 'Álgebra', descripcion: null, limite_usuarios: 10 });
  });

  it('el error SL007 del trigger se muestra tal cual y apunta al límite', async () => {
    select.mockResolvedValue({
      data: null,
      error: { code: 'SL007', message: 'El límite es menor que los participantes actuales' },
    });
    const r = await editarSala(formulario(edicion));
    expect(r).toEqual({ error: 'El límite es menor que los participantes actuales', campo: 'limiteUsuarios' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el error 42501 (RLS) da el mensaje de falta de permiso', async () => {
    select.mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } });
    const r = await editarSala(formulario(edicion));
    expect(r).toEqual({ error: SIN_PERMISO });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un error desconocido da un mensaje general, lo registra y no filtra el detalle', async () => {
    select.mockResolvedValue({ data: null, error: { code: 'XX000', message: 'detalle interno' } });
    const r = await editarSala(formulario(edicion));
    expect(r).toEqual({ error: 'No se pudo guardar la sala. Inténtalo de nuevo.' });
    expect(r.error).not.toMatch(/interno/);
    expect(console.error).toHaveBeenCalledWith('[editarSala] falló:', 'XX000', 'detalle interno');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('si no se tocó ninguna fila (no es tuya o no existe) devuelve sin permiso', async () => {
    select.mockResolvedValue({ data: [], error: null });
    expect(await editarSala(formulario(edicion))).toEqual({ error: SIN_PERMISO });
    select.mockResolvedValue({ data: null, error: null });
    expect(await editarSala(formulario(edicion))).toEqual({ error: SIN_PERMISO });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe('eliminarSala (SCRUM-55)', () => {
  it('rechaza un id no válido sin llamar a la base de datos', async () => {
    const r = await eliminarSala(formulario({ salaId: 'xyz' }));
    expect(r).toEqual({ error: 'La sala no es válida.' });
    expect(from).not.toHaveBeenCalled();
  });

  it('rechaza un formulario sin salaId', async () => {
    expect(await eliminarSala(new FormData())).toEqual({ error: 'La sala no es válida.' });
    expect(from).not.toHaveBeenCalled();
  });

  it('borra la sala (con el id recortado) y revalida las rutas', async () => {
    select.mockResolvedValue({ data: [{ id: UUID }], error: null });
    const r = await eliminarSala(formulario({ salaId: `  ${UUID}  ` }));
    expect(r).toEqual({ ok: true });
    expect(from).toHaveBeenCalledWith('salas');
    expect(del).toHaveBeenCalledTimes(1);
    expect(eq).toHaveBeenCalledWith('id', UUID);
    expect(select).toHaveBeenCalledWith('id');
    expect(revalidatePath).toHaveBeenCalledWith(`/salas/${UUID}`);
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(limpiarFicherosSalaEliminada).toHaveBeenCalledWith(UUID);
  });

  it('si falla el borrado de los ficheros la sala sigue borrada y se registra el error', async () => {
    select.mockResolvedValue({ data: [{ id: UUID }], error: null });
    limpiarFicherosSalaEliminada.mockResolvedValueOnce({ eliminados: 0, error: 'Storage caído' });
    expect(await eliminarSala(formulario({ salaId: UUID }))).toEqual({ ok: true });
    expect(console.error).toHaveBeenCalledWith(
      '[eliminarSala] no se pudieron borrar los ficheros:',
      'Storage caído'
    );
  });

  it('el error 42501 (RLS) da el mensaje de falta de permiso', async () => {
    select.mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } });
    const r = await eliminarSala(formulario({ salaId: UUID }));
    expect(r).toEqual({ error: SIN_PERMISO });
    expect(console.error).toHaveBeenCalledWith('[eliminarSala] falló:', '42501', 'denied');
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('otro error da un mensaje general sin filtrar el detalle', async () => {
    select.mockResolvedValue({ data: null, error: { code: 'XX000', message: 'detalle interno' } });
    const r = await eliminarSala(formulario({ salaId: UUID }));
    expect(r).toEqual({ error: 'No se pudo eliminar la sala. Inténtalo de nuevo.' });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('si no se borró ninguna fila (no es tuya o no existe) devuelve sin permiso', async () => {
    select.mockResolvedValue({ data: [], error: null });
    expect(await eliminarSala(formulario({ salaId: UUID }))).toEqual({ error: SIN_PERMISO });
    select.mockResolvedValue({ data: null, error: null });
    expect(await eliminarSala(formulario({ salaId: UUID }))).toEqual({ error: SIN_PERMISO });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(limpiarFicherosSalaEliminada).not.toHaveBeenCalled();
  });
});
