export const BUCKET_FICHEROS = 'ficheros-salas';
export const MAX_TAMANO_MB = 10;
export const MAX_TAMANO_BYTES = MAX_TAMANO_MB * 1024 * 1024;

export type TipoFicheroPermitido = {
  extension: string;
  mime: string;
  etiqueta: string;
};

export const TIPOS_FICHERO_BASE: readonly TipoFicheroPermitido[] = [
  {
    extension: '.pdf',
    mime: 'application/pdf',
    etiqueta: 'PDF',
  },
  {
    extension: '.png',
    mime: 'image/png',
    etiqueta: 'PNG',
  },
  {
    extension: '.docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    etiqueta: 'DOCX',
  },
  {
    extension: '.pptx',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    etiqueta: 'PPTX',
  },
] as const;

export type FicheroValidable = {
  name: string;
  size: number;
  type: string;
};

export type ResultadoValidacionFichero =
  | { ok: true; mime: string; extension: string; etiqueta: string }
  | { ok: false; error: string };

/**
 * Construye el atributo `accept` para <input type="file">.
 * Admite una lista ampliada de tipos (p. ej. extensiones específicas por grado).
 */
export function construirAccept(
  tipos: readonly TipoFicheroPermitido[] = TIPOS_FICHERO_BASE
): string {
  const valores = tipos.flatMap((t) => [t.extension, t.mime]);
  return Array.from(new Set(valores)).join(',');
}

export const ATRIBUTO_ACCEPT_FICHEROS = construirAccept(TIPOS_FICHERO_BASE);

/**
 * Devuelve la extensión en minúsculas con punto inicial (p. ej. ".pdf") o "".
 */
export function obtenerExtension(nombre: string): string {
  const limpio = nombre.trim();
  const ultimoPunto = limpio.lastIndexOf('.');
  if (ultimoPunto <= 0 || ultimoPunto === limpio.length - 1) return '';
  return limpio.slice(ultimoPunto).toLowerCase();
}

/**
 * Valida tamaño (> 0 y <= 10 MB), extensión y coherencia de MIME.
 * Si el navegador envía `type` vacío (habitual en Windows con Office), usa el MIME de la extensión.
 */
export function validarFichero(
  fichero: FicheroValidable,
  tiposPermitidos: readonly TipoFicheroPermitido[] = TIPOS_FICHERO_BASE
): ResultadoValidacionFichero {
  if (!Number.isFinite(fichero.size) || fichero.size <= 0) {
    return { ok: false, error: 'El archivo está vacío.' };
  }

  if (fichero.size > MAX_TAMANO_BYTES) {
    return {
      ok: false,
      error: `El archivo supera el límite máximo de ${MAX_TAMANO_MB} MB.`,
    };
  }

  const extension = obtenerExtension(fichero.name);
  const tipoPorExtension = tiposPermitidos.find((t) => t.extension === extension);
  const etiquetas = tiposPermitidos.map((t) => t.etiqueta).join(', ');

  if (!tipoPorExtension) {
    return {
      ok: false,
      error: `Formato no permitido. Solo se aceptan archivos ${etiquetas}.`,
    };
  }

  const mimeRecibido = fichero.type.trim().toLowerCase();
  if (mimeRecibido !== '' && mimeRecibido !== tipoPorExtension.mime) {
    return {
      ok: false,
      error: `El tipo de archivo no coincide con su extensión (${tipoPorExtension.etiqueta}).`,
    };
  }

  return {
    ok: true,
    mime: tipoPorExtension.mime,
    extension: tipoPorExtension.extension,
    etiqueta: tipoPorExtension.etiqueta,
  };
}

/**
 * Normaliza el nombre para generar claves seguras en Supabase Storage sin perder la extensión.
 */
export function sanitizarNombreFichero(nombre: string): string {
  const extension = obtenerExtension(nombre);
  const baseOriginal = extension
    ? nombre.trim().slice(0, -extension.length)
    : nombre.trim();

  const baseLimpia = baseOriginal
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 80);

  return `${baseLimpia || 'archivo'}${extension}`;
}

/**
 * Construye la ruta interna en Storage respetando la política RLS: `{salaId}/{uuid}-{nombre}`.
 */
export function construirRutaStorage(
  salaId: string,
  nombreOriginal: string,
  idUnico?: string
): string {
  const prefijo = idUnico ?? crypto.randomUUID();
  return `${salaId}/${prefijo}-${sanitizarNombreFichero(nombreOriginal)}`;
}

/**
 * Formatea bytes a una cadena legible (B, KB o MB).
 */
export function formatearTamano(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1).replace(/\.0$/, '')} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '')} MB`;
}