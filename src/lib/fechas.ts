// Fechas en la hora de la universidad (Europe/Madrid).
//
// Las rachas y los días de estudio se cuentan en esta zona horaria en toda la aplicación, igual
// que en la base de datos (finalizar_sesion_sala calcula el logro de racha con
// `salida at time zone 'Europe/Madrid'`). Antes cada página usaba una cosa (UTC, la hora del
// servidor o la de Madrid) y la racha cambiaba de una página a otra cerca de medianoche.

export const ZONA_HORARIA = 'Europe/Madrid';

const fmtFecha = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const fmtHora = new Intl.DateTimeFormat('es-ES', {
  timeZone: ZONA_HORARIA,
  hour: 'numeric',
  hourCycle: 'h23',
});

/** Día (YYYY-MM-DD) en Madrid de un instante */
export function fechaMadrid(instante: Date | string): string {
  return fmtFecha.format(typeof instante === 'string' ? new Date(instante) : instante);
}

/** Hora (0-23) en Madrid de un instante */
export function horaMadrid(instante: Date | string): number {
  return Number(fmtHora.format(typeof instante === 'string' ? new Date(instante) : instante));
}

/** Suma días a una fecha YYYY-MM-DD (aritmética de calendario, sin zonas horarias) */
export function sumarDias(fecha: string, dias: number): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  cursor.setUTCDate(cursor.getUTCDate() + dias);
  return cursor.toISOString().slice(0, 10);
}

/**
 * Rachas de días seguidos con alguna sesión terminada.
 * - record: la racha más larga.
 * - actual: la racha que termina hoy, o ayer (el día de hoy aún no ha acabado: no se pierde la
 *   racha hasta que pasa un día entero sin estudiar).
 */
export function calcularRachas(
  instantes: (Date | string)[],
  ahora: Date = new Date()
): { actual: number; record: number } {
  // Fechas YYYY-MM-DD: el orden alfabético es también el cronológico
  const dias = [...new Set(instantes.map((i) => fechaMadrid(i)))].sort((a, b) =>
    a.localeCompare(b)
  );
  if (dias.length === 0) return { actual: 0, record: 0 };

  let record = 1;
  let tramo = 1;
  for (let i = 1; i < dias.length; i++) {
    tramo = sumarDias(dias[i - 1], 1) === dias[i] ? tramo + 1 : 1;
    if (tramo > record) record = tramo;
  }

  const hoy = fechaMadrid(ahora);
  const ultimo = dias[dias.length - 1];
  const actual = ultimo === hoy || ultimo === sumarDias(hoy, -1) ? tramo : 0;

  return { actual, record };
}
