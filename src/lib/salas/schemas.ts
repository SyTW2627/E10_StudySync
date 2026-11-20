// src/lib/salas/schemas.ts
//
// Validación del formulario de crear sala (SCRUM-52) y tiempos configurables del Pomodoro.
// Los límites coinciden con las funciones crear_sala / configurar_pomodoro y los check de las tablas.
import { z } from 'zod';

export const LIMITES_SALA = {
  nombre: { min: 3, max: 60 },
  descripcionMax: 300,
  participantes: { min: 2, max: 50 },
  password: { min: 4, max: 64 },
  pomodoro: {
    estudio: { min: 5, max: 120 },
    descansoCorto: { min: 1, max: 30 },
    descansoLargo: { min: 5, max: 60 },
  },
} as const;

const L = LIMITES_SALA;

export const crearSalaSchema = z
  .object({
    asignaturaId: z.number().int().positive('Elige una asignatura.'),
    nombre: z
      .string()
      .trim()
      .min(L.nombre.min, `El nombre necesita al menos ${L.nombre.min} caracteres.`)
      .max(L.nombre.max, `El nombre no puede pasar de ${L.nombre.max} caracteres.`),
    descripcion: z
      .string()
      .trim()
      .max(L.descripcionMax, `La descripción no puede pasar de ${L.descripcionMax} caracteres.`)
      .optional(),
    tipo: z.string().refine((v) => v === 'publica' || v === 'privada', 'Elige si la sala es pública o privada.'),
    minutosEstudio: z
      .number()
      .int('Debe ser un número entero.')
      .min(L.pomodoro.estudio.min, `Mínimo ${L.pomodoro.estudio.min} min.`)
      .max(L.pomodoro.estudio.max, `Máximo ${L.pomodoro.estudio.max} min.`)
      .default(25),
    minutosDescansoCorto: z
      .number()
      .int('Debe ser un número entero.')
      .min(L.pomodoro.descansoCorto.min, `Mínimo ${L.pomodoro.descansoCorto.min} min.`)
      .max(L.pomodoro.descansoCorto.max, `Máximo ${L.pomodoro.descansoCorto.max} min.`)
      .default(5),
    minutosDescansoLargo: z
      .number()
      .int('Debe ser un número entero.')
      .min(L.pomodoro.descansoLargo.min, `Mínimo ${L.pomodoro.descansoLargo.min} min.`)
      .max(L.pomodoro.descansoLargo.max, `Máximo ${L.pomodoro.descansoLargo.max} min.`)
      .default(15),
    password: z.string().optional(),
    limiteUsuarios: z
      .number()
      .int()
      .min(L.participantes.min, `Mínimo ${L.participantes.min} participantes.`)
      .max(L.participantes.max, `Máximo ${L.participantes.max} participantes.`),
  })
  // Una sala privada necesita contraseña
  .refine(
    (d) =>
      d.tipo !== 'privada' ||
      (d.password !== undefined && d.password.length >= L.password.min && d.password.length <= L.password.max),
    {
      message: `Las salas privadas necesitan una contraseña de ${L.password.min} a ${L.password.max} caracteres.`,
      path: ['password'],
    },
  );

export type CrearSalaDatos = z.infer<typeof crearSalaSchema>;

// Los campos del formulario, tal como los escribe el usuario (todos son texto)
export type CampoFormularioSala =
  | 'asignaturaId'
  | 'nombre'
  | 'descripcion'
  | 'tipo'
  | 'password'
  | 'limiteUsuarios'
  | 'minutosEstudio'
  | 'minutosDescansoCorto'
  | 'minutosDescansoLargo';

export type ValoresFormularioSala = Record<CampoFormularioSala, string>;
export type ErroresFormularioSala = Partial<Record<CampoFormularioSala, string>>;

// Un número del formulario: vacío o no numérico se convierte en 0, que el esquema rechaza
// con su mensaje en español (en lugar del genérico de Zod)
function numero(texto: string): number {
  const t = texto.trim();
  if (t === '') return 0;
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

// Textos del formulario -> objeto que valida el esquema. Los campos opcionales vacíos se
// quedan sin valor.
function aDatos(v: ValoresFormularioSala): Record<string, unknown> {
  const descripcion = v.descripcion.trim();
  return {
    asignaturaId: numero(v.asignaturaId),
    nombre: v.nombre,
    descripcion: descripcion === '' ? undefined : descripcion,
    tipo: v.tipo === '' ? 'publica' : v.tipo,
    password: v.password === '' ? undefined : v.password,
    limiteUsuarios: numero(v.limiteUsuarios),
    minutosEstudio: v.minutosEstudio === undefined ? undefined : numero(v.minutosEstudio),
    minutosDescansoCorto:
      v.minutosDescansoCorto === undefined ? undefined : numero(v.minutosDescansoCorto),
    minutosDescansoLargo:
      v.minutosDescansoLargo === undefined ? undefined : numero(v.minutosDescansoLargo),
  };
}

// FormData -> objeto que valida el esquema (lo usa la Server Action)
export function leerFormularioCrearSala(formData: FormData): Record<string, unknown> {
  const texto = (campo: CampoFormularioSala) => String(formData.get(campo) ?? '');
  return aDatos({
    asignaturaId: texto('asignaturaId'),
    nombre: texto('nombre'),
    descripcion: texto('descripcion'),
    tipo: texto('tipo'),
    password: texto('password'),
    limiteUsuarios: texto('limiteUsuarios'),
    minutosEstudio: String(formData.get('minutosEstudio') ?? '25'),
    minutosDescansoCorto: String(formData.get('minutosDescansoCorto') ?? '5'),
    minutosDescansoLargo: String(formData.get('minutosDescansoLargo') ?? '15'),
  });
}

// Valida los valores del formulario y devuelve UN error por campo (el primero). Es una función
// pura: el formulario la llama al renderizar, sin efectos ni estado de errores aparte.
export function validarFormularioSala(
  valores: ValoresFormularioSala,
): { ok: true } | { ok: false; errores: ErroresFormularioSala } {
  const r = crearSalaSchema.safeParse(aDatos(valores));
  if (r.success) return { ok: true };
  const errores: ErroresFormularioSala = {};
  for (const problema of r.error.issues) {
    const campo = String(problema.path[0]) as CampoFormularioSala;
    if (!(campo in errores)) errores[campo] = problema.message;
  }
  return { ok: false, errores };
}