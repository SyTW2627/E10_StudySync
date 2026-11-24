import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  eliminarFicheroSala,
  listarFicherosSala,
  obtenerUrlDescargaFichero,
  subirFicheroSala,
} from '@/lib/ficheros/ficheros-service';
import { BUCKET_FICHEROS } from '@/lib/ficheros/validaciones';

type FilaMock = {
  id: string;
  sala_id: string;
  subido_por: string;
  url: string;
  nombre: string;
  tipo_mime: string;
  tamano: number;
  created_at: string;
};

const SALA_ID = '11111111-1111-1111-1111-111111111111';

const filaBase: FilaMock = {
  id: 'f-1',
  sala_id: SALA_ID,
  subido_por: 'u-1',
  url: `${SALA_ID}/abc-tema1.pdf`,
  nombre: 'tema1.pdf',
  tipo_mime: 'application/pdf',
  tamano: 2048,
  created_at: '2026-11-24T10:00:00Z',
};

function crearSupabaseMock(opciones?: {
  ficherosSelect?: { data: FilaMock[] | null; error: { message: string } | null };
  ficherosInsert?: { data: FilaMock | null; error: { message: string } | null };
  ficherosDelete?: { error: { message: string } | null };
  perfilesSelect?: { data: { id: string; nombre: string | null }[] | null };
  storageUpload?: { error: { message: string } | null };
  storageRemove?: { error: { message: string } | null };
  storageSignedUrl?: { data: { signedUrl?: string } | null; error: { message: string } | null };
}) {
  const order = vi.fn().mockResolvedValue(
    opciones?.ficherosSelect ?? { data: [], error: null }
  );
  const eqSelect = vi.fn(() => ({ order }));

  const single = vi.fn().mockResolvedValue(
    opciones?.ficherosInsert ?? { data: filaBase, error: null }
  );
  const selectInsert = vi.fn(() => ({ single }));
  const insert = vi.fn(() => ({ select: selectInsert }));

  const eqDelete = vi.fn().mockResolvedValue(
    opciones?.ficherosDelete ?? { error: null }
  );
  const del = vi.fn(() => ({ eq: eqDelete }));

  const inPerfiles = vi.fn().mockResolvedValue(
    opciones?.perfilesSelect ?? { data: [{ id: 'u-1', nombre: 'ana' }] }
  );
  const selectPerfiles = vi.fn(() => ({ in: inPerfiles }));

  const from = vi.fn((tabla: string) => {
    if (tabla === 'perfiles') {
      return { select: selectPerfiles };
    }
    return {
      select: vi.fn(() => ({ eq: eqSelect })),
      insert,
      delete: del,
    };
  });

  const upload = vi.fn().mockResolvedValue(
    opciones?.storageUpload ?? { error: null }
  );
  const remove = vi.fn().mockResolvedValue(
    opciones?.storageRemove ?? { error: null }
  );
  const createSignedUrl = vi.fn().mockResolvedValue(
    opciones?.storageSignedUrl ?? {
      data: { signedUrl: 'https://storage.test/signed/tema1.pdf' },
      error: null,
    }
  );
  const storageFrom = vi.fn(() => ({ upload, remove, createSignedUrl }));

  const supabase = {
    from,
    storage: { from: storageFrom },
  } as unknown as SupabaseClient;

  return {
    supabase,
    spies: {
      from,
      eqSelect,
      order,
      insert,
      del,
      eqDelete,
      inPerfiles,
      storageFrom,
      upload,
      remove,
      createSignedUrl,
    },
  };
}

beforeEach(() => vi.clearAllMocks());

describe('listarFicherosSala', () => {
  it('devuelve los ficheros con nombres de autor deduplicados y usa "Usuario" como fallback', async () => {
    const filas: FilaMock[] = [
      filaBase,
      { ...filaBase, id: 'f-2', subido_por: 'u-1', nombre: 'tema2.pdf' },
      { ...filaBase, id: 'f-3', subido_por: 'u-2', nombre: 'esquema.png' },
      { ...filaBase, id: 'f-4', subido_por: 'u-3', nombre: 'diapos.pptx' },
    ];

    const { supabase, spies } = crearSupabaseMock({
      ficherosSelect: { data: filas, error: null },
      perfilesSelect: {
        data: [
          { id: 'u-1', nombre: 'ana' },
          { id: 'u-2', nombre: null },
        ],
      },
    });

    const res = await listarFicherosSala(supabase, SALA_ID);

    expect(spies.eqSelect).toHaveBeenCalledWith('sala_id', SALA_ID);
    expect(spies.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(spies.inPerfiles).toHaveBeenCalledWith('id', ['u-1', 'u-2', 'u-3']);
    expect(res.data?.map((f) => f.autor_nombre)).toEqual([
      'ana',
      'ana',
      'Usuario',
      'Usuario',
    ]);
  });

  it('tolera perfiles nulos asignando "Usuario" a todos los ficheros', async () => {
    const { supabase } = crearSupabaseMock({
      ficherosSelect: { data: [filaBase], error: null },
      perfilesSelect: { data: null },
    });

    const res = await listarFicherosSala(supabase, SALA_ID);

    expect(res).toEqual({
      data: [{ ...filaBase, autor_nombre: 'Usuario' }],
    });
  });

  it('devuelve lista vacía sin consultar perfiles cuando no hay ficheros o data es null', async () => {
    const mockVacio = crearSupabaseMock({
      ficherosSelect: { data: [], error: null },
    });
    expect(await listarFicherosSala(mockVacio.supabase, SALA_ID)).toEqual({ data: [] });
    expect(mockVacio.spies.inPerfiles).not.toHaveBeenCalled();

    const mockNull = crearSupabaseMock({
      ficherosSelect: { data: null, error: null },
    });
    expect(await listarFicherosSala(mockNull.supabase, SALA_ID)).toEqual({ data: [] });
    expect(mockNull.spies.inPerfiles).not.toHaveBeenCalled();
  });

  it('devuelve error si falla la consulta en BD', async () => {
    const { supabase } = crearSupabaseMock({
      ficherosSelect: { data: null, error: { message: 'Permiso denegado' } },
    });

    const res = await listarFicherosSala(supabase, SALA_ID);

    expect(res).toEqual({ error: 'Permiso denegado' });
  });
});

describe('subirFicheroSala', () => {
  const crearPdfValido = () =>
    new File(['contenido pdf'], 'Tema 1.pdf', { type: 'application/pdf' });

  it('rechaza archivos inválidos sin llamar a Storage ni a BD', async () => {
    const { supabase, spies } = crearSupabaseMock();
    const invalido = new File(['datos'], 'foto.jpg', { type: 'image/jpeg' });

    const res = await subirFicheroSala(supabase, {
      salaId: SALA_ID,
      usuarioId: 'u-1',
      file: invalido,
    });

    expect(res.error).toContain('Formato no permitido');
    expect(spies.upload).not.toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
  });

  it('devuelve error si falla la subida a Storage sin insertar en BD', async () => {
    const { supabase, spies } = crearSupabaseMock({
      storageUpload: { error: { message: 'Bucket lleno' } },
    });

    const res = await subirFicheroSala(supabase, {
      salaId: SALA_ID,
      usuarioId: 'u-1',
      file: crearPdfValido(),
    });

    expect(res).toEqual({ error: 'No se pudo subir el archivo: Bucket lleno' });
    expect(spies.insert).not.toHaveBeenCalled();
    expect(spies.remove).not.toHaveBeenCalled();
  });

  it('elimina el archivo de Storage si falla el insert en BD (con error explícito o sin fila)', async () => {
    const conError = crearSupabaseMock({
      ficherosInsert: { data: null, error: { message: 'Violación RLS' } },
    });

    const resError = await subirFicheroSala(conError.supabase, {
      salaId: SALA_ID,
      usuarioId: 'u-1',
      file: crearPdfValido(),
    });

    expect(resError).toEqual({ error: 'Violación RLS' });
    expect(conError.spies.remove).toHaveBeenCalledTimes(1);

    const sinFila = crearSupabaseMock({
      ficherosInsert: { data: null, error: null },
    });

    const resSinFila = await subirFicheroSala(sinFila.supabase, {
      salaId: SALA_ID,
      usuarioId: 'u-1',
      file: crearPdfValido(),
    });

    expect(resSinFila).toEqual({ error: 'No se pudo registrar el archivo.' });
    expect(sinFila.spies.remove).toHaveBeenCalledTimes(1);
  });

  it('sube a Storage, inserta metadatos en BD y devuelve el fichero con el nombre del autor', async () => {
    const archivo = crearPdfValido();
    const { supabase, spies } = crearSupabaseMock({
      ficherosInsert: { data: filaBase, error: null },
      perfilesSelect: { data: [{ id: 'u-1', nombre: 'pablo' }] },
    });

    const res = await subirFicheroSala(supabase, {
      salaId: SALA_ID,
      usuarioId: 'u-1',
      file: archivo,
    });

    expect(spies.storageFrom).toHaveBeenCalledWith(BUCKET_FICHEROS);
    const [rutaSubida, fileSubido, opcionesUpload] = spies.upload.mock.calls[0];
    expect(rutaSubida).toMatch(new RegExp(`^${SALA_ID}/.+Tema_1\\.pdf$`));
    expect(fileSubido).toBe(archivo);
    expect(opcionesUpload).toEqual({ contentType: 'application/pdf', upsert: false });

    expect(spies.insert).toHaveBeenCalledWith({
      sala_id: SALA_ID,
      subido_por: 'u-1',
      url: rutaSubida,
      nombre: 'Tema 1.pdf',
      tipo_mime: 'application/pdf',
      tamano: archivo.size,
    });
    expect(res).toEqual({
      data: { ...filaBase, autor_nombre: 'pablo' },
    });
  });
});

describe('obtenerUrlDescargaFichero', () => {
  it('genera una URL firmada con expiración por defecto y personalizada', async () => {
    const { supabase, spies } = crearSupabaseMock();

    const resDefault = await obtenerUrlDescargaFichero(supabase, filaBase.url, 'tema1.pdf');
    expect(resDefault).toEqual({ url: 'https://storage.test/signed/tema1.pdf' });
    expect(spies.createSignedUrl).toHaveBeenCalledWith(filaBase.url, 60, {
      download: 'tema1.pdf',
    });

    await obtenerUrlDescargaFichero(supabase, filaBase.url, 'tema1.pdf', 300);
    expect(spies.createSignedUrl).toHaveBeenLastCalledWith(filaBase.url, 300, {
      download: 'tema1.pdf',
    });
  });

  it('devuelve el mensaje de error de Storage o el mensaje genérico si no llega signedUrl', async () => {
    const conError = crearSupabaseMock({
      storageSignedUrl: { data: null, error: { message: 'Objeto no encontrado' } },
    });
    expect(
      await obtenerUrlDescargaFichero(conError.supabase, filaBase.url, 'tema1.pdf')
    ).toEqual({ error: 'Objeto no encontrado' });

    const sinUrl = crearSupabaseMock({
      storageSignedUrl: { data: {}, error: null },
    });
    expect(
      await obtenerUrlDescargaFichero(sinUrl.supabase, filaBase.url, 'tema1.pdf')
    ).toEqual({ error: 'No se pudo generar el enlace de descarga.' });
  });
});

describe('eliminarFicheroSala', () => {
  it('borra primero en BD y luego en Storage devolviendo ok: true', async () => {
    const { supabase, spies } = crearSupabaseMock();

    const res = await eliminarFicheroSala(supabase, filaBase);

    expect(spies.eqDelete).toHaveBeenCalledWith('id', filaBase.id);
    expect(spies.remove).toHaveBeenCalledWith([filaBase.url]);
    expect(res).toEqual({ ok: true });
  });

  it('corta y no toca Storage si falla el borrado en BD', async () => {
    const { supabase, spies } = crearSupabaseMock({
      ficherosDelete: { error: { message: 'Solo el autor o admin puede borrar' } },
    });

    const res = await eliminarFicheroSala(supabase, filaBase);

    expect(res).toEqual({ error: 'Solo el autor o admin puede borrar' });
    expect(spies.remove).not.toHaveBeenCalled();
  });

  it('registra console.error pero devuelve ok: true si falla la limpieza en Storage tras borrar en BD', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { supabase } = crearSupabaseMock({
      storageRemove: { error: { message: 'Error de red' } },
    });

    const res = await eliminarFicheroSala(supabase, filaBase);

    expect(res).toEqual({ ok: true });
    expect(consola).toHaveBeenCalledWith(
      'Archivo borrado en BD pero falló la limpieza en Storage:',
      { message: 'Error de red' }
    );
    consola.mockRestore();
  });
});