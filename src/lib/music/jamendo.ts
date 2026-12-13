// Búsqueda de música en Jamendo (https://developer.jamendo.com/v3.0).
// Jamendo ofrece canciones completas con licencia Creative Commons, gratis para uso no comercial.
// El client_id va SOLO en el servidor (route handler /api/musica/buscar), nunca en el navegador.
import { z } from 'zod';

export const URL_JAMENDO = 'https://api.jamendo.com/v3.0/tracks/';
export const RESULTADOS_POR_BUSQUEDA = 20;
/** Sin texto de búsqueda se proponen canciones de esta etiqueta, para estudiar. */
export const ETIQUETA_POR_DEFECTO = 'lofi';

/** Lo que devolvemos al navegador: solo lo que necesita el reproductor. */
export type Cancion = {
  id: string;
  titulo: string;
  artista: string;
  duracion: number; // segundos
  portada: string | null;
  audio: string; // URL del MP3
  enlace: string | null; // página de la canción en Jamendo (atribución de la licencia CC)
};

export const busquedaSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, 'La búsqueda no puede pasar de 100 caracteres')
    .optional()
    .transform((q) => q || undefined),
});

/** Forma de cada canción en la respuesta de Jamendo (solo los campos que usamos). */
const cancionJamendoSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  artist_name: z.string(),
  duration: z.coerce.number().catch(0),
  image: z.string().optional().catch(undefined),
  album_image: z.string().optional().catch(undefined),
  audio: z.string(),
  shareurl: z.string().optional().catch(undefined),
});

const respuestaJamendoSchema = z.object({
  headers: z.object({
    status: z.string(),
    error_message: z.string().optional(),
  }),
  results: z.array(z.unknown()),
});

export class ErrorJamendo extends Error {}

export function construirUrlBusqueda(clientId: string, q?: string): string {
  const url = new URL(URL_JAMENDO);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', String(RESULTADOS_POR_BUSQUEDA));
  url.searchParams.set('audioformat', 'mp32');
  url.searchParams.set('imagesize', '100');
  if (q) {
    url.searchParams.set('search', q);
    url.searchParams.set('order', 'relevance');
  } else {
    url.searchParams.set('tags', ETIQUETA_POR_DEFECTO);
    url.searchParams.set('order', 'popularity_total');
  }
  return url.toString();
}

/** Convierte una canción de Jamendo al formato de la app. Devuelve null si no se puede reproducir. */
export function normalizarCancion(dato: unknown): Cancion | null {
  const r = cancionJamendoSchema.safeParse(dato);
  if (!r.success || !r.data.audio) return null;
  const c = r.data;
  return {
    id: c.id,
    titulo: c.name,
    artista: c.artist_name,
    duracion: c.duration,
    portada: c.image || c.album_image || null,
    audio: c.audio,
    enlace: c.shareurl || null,
  };
}

/**
 * Llama a Jamendo y devuelve las canciones reproducibles.
 * Lanza ErrorJamendo si Jamendo falla o responde algo inesperado.
 */
export async function buscarCanciones(
  clientId: string,
  q?: string,
  fetcher: typeof fetch = fetch
): Promise<Cancion[]> {
  let res: Response;
  try {
    // Next guarda la respuesta 1 hora: búsquedas repetidas no gastan cuota de Jamendo
    res = await fetcher(construirUrlBusqueda(clientId, q), { next: { revalidate: 3600 } });
  } catch {
    throw new ErrorJamendo('No se pudo conectar con Jamendo');
  }
  if (!res.ok) throw new ErrorJamendo(`Jamendo respondió ${res.status}`);

  const cuerpo = respuestaJamendoSchema.safeParse(await res.json().catch(() => null));
  if (!cuerpo.success) throw new ErrorJamendo('Respuesta de Jamendo no válida');
  if (cuerpo.data.headers.status !== 'success') {
    throw new ErrorJamendo(cuerpo.data.headers.error_message || 'Error de Jamendo');
  }

  return cuerpo.data.results.map(normalizarCancion).filter((c): c is Cancion => c !== null);
}

/** 125 -> "2:05" */
export function formatearDuracion(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 0) return '0:00';
  const total = Math.floor(segundos);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
