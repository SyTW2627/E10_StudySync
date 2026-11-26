import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BUCKET_FICHEROS,
  construirRutaStorage,
  sanitizarNombreFichero,
  validarFichero
} from '@/lib/ficheros/validaciones';
import JSZip from 'jszip';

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

function nombreUnicoEnZip(nombre: string, usados: Set<string>): string {
  if (!usados.has(nombre)) {
    usados.add(nombre);
    return nombre;
  }

  const ultimoPunto = nombre.lastIndexOf('.');
  const base = ultimoPunto > 0 ? nombre.slice(0, ultimoPunto) : nombre;
  const ext = ultimoPunto > 0 ? nombre.slice(ultimoPunto) : '';

  let contador = 2;
  let candidato = `${base} (${contador})${ext}`;
  while (usados.has(candidato)) {
    contador += 1;
    candidato = `${base} (${contador})${ext}`;
  }
  usados.add(candidato);
  return candidato;
}

function dispararDescargaNavegador(href: string, nombre: string) {
  const enlace = document.createElement('a');
  enlace.href = href;
  enlace.download = nombre;
  enlace.rel = 'noopener noreferrer';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
}

/**
 * Descarga todos los ficheros de la sala:
 * - Si hay 1 archivo, descarga directa.
 * - Si hay 2 o más, los empaqueta en un único .zip evitando colisiones de nombre.
 */
export async function descargarTodosLosFicheros(
  supabase: SupabaseClient,
  ficheros: FicheroSala[],
  nombreSala: string
): Promise<{ ok?: true; error?: string }> {
  if (ficheros.length === 0) {
    return { error: 'No hay archivos para descargar.' };
  }

  if (ficheros.length === 1) {
    const unico = ficheros[0];
    const res = await obtenerUrlDescargaFichero(supabase, unico.url, unico.nombre);
    if (res.error || !res.url) {
      return { error: res.error ?? 'No se pudo descargar el archivo.' };
    }
    dispararDescargaNavegador(res.url, unico.nombre);
    return { ok: true };
  }

  const zip = new JSZip();
  const nombresUsados = new Set<string>();
  let descargados = 0;

  for (const fichero of ficheros) {
    const res = await obtenerUrlDescargaFichero(supabase, fichero.url, fichero.nombre, 120);
    if (res.error || !res.url) continue;

    const respuesta = await fetch(res.url);
    if (!respuesta.ok) continue;

    const blob = await respuesta.blob();
    zip.file(nombreUnicoEnZip(fichero.nombre, nombresUsados), blob);
    descargados += 1;
  }

  if (descargados === 0) {
    return { error: 'No se pudo descargar ninguno de los archivos de la sala.' };
  }

  const contenidoZip = await zip.generateAsync({ type: 'blob' });
  const objectUrl = URL.createObjectURL(contenidoZip);
  const nombreZip = `${sanitizarNombreFichero(nombreSala) || 'sala'}-archivos.zip`;

  try {
    dispararDescargaNavegador(objectUrl, nombreZip);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  return { ok: true };
}

/**
 * Elimina todos los ficheros de la sala en Storage y en public.ficheros.
 * Debe llamarse únicamente cuando el usuario que sale es el último participante
 * (con rol admin vigente antes de abandonar participantes).
 */
export async function eliminarTodosLosFicherosSala(
  supabase: SupabaseClient,
  salaId: string
): Promise<{ eliminados: number; error?: string }> {
  const { data: filas, error: errorSelect } = await supabase
    .from('ficheros')
    .select('id, url')
    .eq('sala_id', salaId);

  if (errorSelect) {
    return { eliminados: 0, error: errorSelect.message };
  }

  if (!filas || filas.length === 0) {
    return { eliminados: 0 };
  }

  const rutas = filas.map((f) => f.url).filter(Boolean);

  if (rutas.length > 0) {
    const { error: errorStorage } = await supabase.storage
      .from(BUCKET_FICHEROS)
      .remove(rutas);

    if (errorStorage) {
      return { eliminados: 0, error: errorStorage.message };
    }
  }

  const { error: errorBD } = await supabase
    .from('ficheros')
    .delete()
    .eq('sala_id', salaId);

  if (errorBD) {
    return { eliminados: 0, error: errorBD.message };
  }

  return { eliminados: filas.length };
}