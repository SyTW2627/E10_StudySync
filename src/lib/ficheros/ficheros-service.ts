import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BUCKET_FICHEROS,
  construirRutaStorage,
  validarFichero
} from '@/lib/ficheros/validaciones';

export type FicheroSala = {
  id: string;
  sala_id: string;
  subido_por: string;
  url: string;
  nombre: string;
  tipo_mime: string;
  tamano: number;
  created_at: string;
  autor_nombre: string;
};

type FicheroFilaBD = Omit<FicheroSala, 'autor_nombre'>

async function adjuntarAutores(
  supabase: SupabaseClient,
  filas: FicheroFilaBD[]
): Promise<FicheroSala[]> {
  if (filas.length === 0) return [];

  const autorIds = Array.from(new Set(filas.map((f) => f.subido_por)));
  const { data: perfiles } = await supabase
    .from('perfiles')
    .select('id, nombre')
    .in('id', autorIds);

  const mapaAutores = new Map<string, string>();
  for (const p of perfiles ?? []) {
    if (p.nombre) mapaAutores.set(p.id, p.nombre);
  }

  return filas.map((f) => ({
    ...f,
    autor_nombre: mapaAutores.get(f.subido_por) ?? 'Usuario',
  }));
}

export async function listarFicherosSala(
  supabase: SupabaseClient,
  salaId: string
): Promise<{ data?: FicheroSala[]; error?: string }> {
  const { data, error } = await supabase
    .from('ficheros')
    .select('id, sala_id, subido_por, url, nombre, tipo_mime, tamano, created_at')
    .eq('sala_id', salaId)
    .order('created_at', { ascending: false });

  if (error) {
    return { error: error.message };
  }

  const ficheros = await adjuntarAutores(supabase, (data ?? []) as FicheroFilaBD[]);
  return { data: ficheros };
}

export async function subirFicheroSala(
  supabase: SupabaseClient,
  params: { salaId: string; usuarioId: string; file: File }
): Promise<{ data?: FicheroSala; error?: string }> {
  const { salaId, usuarioId, file } = params;

  const validacion = validarFichero(file);
  if (!validacion.ok) {
    return { error: validacion.error };
  }

  const ruta = construirRutaStorage(salaId, file.name);

  const { error: errorStorage } = await supabase.storage
    .from(BUCKET_FICHEROS)
    .upload(ruta, file, {
      contentType: validacion.mime,
      upsert: false,
    });

  if (errorStorage) {
    return { error: `No se pudo subir el archivo: ${errorStorage.message}` };
  }

  const { data: insertado, error: errorBD } = await supabase
    .from('ficheros')
    .insert({
      sala_id: salaId,
      subido_por: usuarioId,
      url: ruta,
      nombre: file.name,
      tipo_mime: validacion.mime,
      tamano: file.size,
    })
    .select('id, sala_id, subido_por, url, nombre, tipo_mime, tamano, created_at')
    .single();

  if (errorBD || !insertado) {
    await supabase.storage.from(BUCKET_FICHEROS).remove([ruta]);
    return { error: errorBD?.message ?? 'No se pudo registrar el archivo.' };
  }

  const [completo] = await adjuntarAutores(supabase, [insertado as FicheroFilaBD]);
  return { data: completo };
}

export async function obtenerUrlDescargaFichero(
  supabase: SupabaseClient,
  ruta: string,
  nombreDescarga: string,
  expiracionSegundos = 60
): Promise<{ url?: string; error?: string }> {
  const { data, error } = await supabase.storage
    .from(BUCKET_FICHEROS)
    .createSignedUrl(ruta, expiracionSegundos, {
      download: nombreDescarga,
    });

  if (error || !data?.signedUrl) {
    return { error: error?.message ?? 'No se pudo generar el enlace de descarga.' };
  }

  return { url: data.signedUrl };
}

export async function eliminarFicheroSala(
  supabase: SupabaseClient,
  fichero: Pick<FicheroSala, 'id' | 'url'>
): Promise<{ ok?: true; error?: string }> {
  const { error: errorBD } = await supabase
    .from('ficheros')
    .delete()
    .eq('id', fichero.id);

  if (errorBD) {
    return { error: errorBD.message };
  }

  const { error: errorStorage } = await supabase.storage
    .from(BUCKET_FICHEROS)
    .remove([fichero.url]);

  if (errorStorage) {
    console.error('Archivo borrado en BD pero falló la limpieza en Storage:', errorStorage);
  }

  return { ok: true };
}