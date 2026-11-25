// Chat de la sala: lógica pura (sin React ni Supabase) para poder probarla aparte.
// Los mensajes viajan por Supabase Realtime Broadcast y NO se guardan en la base de datos:
// quien entra en la sala solo ve los mensajes enviados a partir de ese momento.

/** Mismo límite que el CHECK de la tabla `mensajes`, por si más adelante se persisten. */
export const MAX_LONGITUD_MENSAJE = 2000;

/** Mensajes que se conservan en memoria; los más antiguos se descartan. */
export const MAX_MENSAJES_EN_MEMORIA = 200;

export const EVENTO_MENSAJE = 'mensaje';

export type MensajeChat = {
  id: string;
  autorId: string;
  autorNombre: string;
  contenido: string;
  enviadoEn: string; // ISO 8601
};

export type ResultadoValidacion = { ok: true; contenido: string } | { ok: false; error: string };

/** Recorta espacios y comprueba que el texto no esté vacío ni sea demasiado largo. */
export function validarContenido(texto: string): ResultadoValidacion {
  const contenido = texto.trim();
  if (!contenido) return { ok: false, error: 'El mensaje está vacío' };
  if (contenido.length > MAX_LONGITUD_MENSAJE) {
    return { ok: false, error: `Máximo ${MAX_LONGITUD_MENSAJE} caracteres` };
  }
  return { ok: true, contenido };
}

export function crearMensaje(autorId: string, autorNombre: string, contenido: string): MensajeChat {
  return {
    id: crypto.randomUUID(),
    autorId,
    autorNombre,
    contenido,
    enviadoEn: new Date().toISOString(),
  };
}

/**
 * Comprueba que lo recibido por el canal tiene forma de mensaje.
 * Broadcast no valida nada en el servidor, así que no nos fiamos del payload.
 */
export function esMensajeValido(dato: unknown): dato is MensajeChat {
  if (typeof dato !== 'object' || dato === null) return false;
  const m = dato as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    typeof m.autorId === 'string' &&
    typeof m.autorNombre === 'string' &&
    typeof m.contenido === 'string' &&
    typeof m.enviadoEn === 'string' &&
    validarContenido(m.contenido).ok &&
    !Number.isNaN(Date.parse(m.enviadoEn))
  );
}

/** Añade un mensaje evitando duplicados y respetando el máximo en memoria. */
export function anadirMensaje(lista: MensajeChat[], nuevo: MensajeChat): MensajeChat[] {
  if (lista.some((m) => m.id === nuevo.id)) return lista;
  return [...lista, nuevo].slice(-MAX_MENSAJES_EN_MEMORIA);
}

export function formatearHora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
