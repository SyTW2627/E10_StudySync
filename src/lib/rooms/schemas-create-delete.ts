// src/lib/salas/schemas.ts
//
// Validación del formulario de crear sala (SCRUM-52). Los límites son los de la función
// crear_sala y los check de las tablas: si cambia uno, hay que cambiar los otros.
// El Pomodoro (tiempos) y el modo de estudio no se piden todavía: llegan con la SCRUM-63.
import { z } from 'zod';

export const LIMITES_SALA = {
  nombre: { min: 3, max: 60 },
  descripcionMax: 300,
  participantes: { min: 2, max: 50 },
  password: { min: 4, max: 64 },
} as const;

const L = LIMITES_SALA;

const camposSala = z.object({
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
    password: z.string().optional(),
    limiteUsuarios: z
      .number()
      .int()
      .min(L.participantes.min, `Mínimo ${L.participantes.min} participantes.`)
      .max(L.participantes.max, `Máximo ${L.participantes.max} participantes.`),
});

// Una sala privada necesita contraseña
export const crearSalaSchema = camposSala.refine(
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
  | 'limiteUsuarios';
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

// ---------------------------------------------------------------------------
// Editar una sala (SCRUM-55). Solo se pueden cambiar el nombre, la descripción y el límite:
// el tipo, la contraseña, la asignatura y el creador no los deja tocar la base de datos.
// ---------------------------------------------------------------------------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const salaIdSchema = z.string().refine((v) => UUID.test(v), 'La sala no es válida.');

const camposEdicion = camposSala.pick({ nombre: true, descripcion: true, limiteUsuarios: true });
export const editarSalaSchema = camposEdicion.extend({ salaId: salaIdSchema });

export type CampoEdicionSala = 'nombre' | 'descripcion' | 'limiteUsuarios';
export type ValoresEdicionSala = Record<CampoEdicionSala, string>;
export type ErroresEdicionSala = Partial<Record<CampoEdicionSala, string>>;

function datosDeEdicion(v: ValoresEdicionSala) {
  const descripcion = v.descripcion.trim();
  return {
    nombre: v.nombre,
    descripcion: descripcion === '' ? undefined : descripcion,
    limiteUsuarios: numero(v.limiteUsuarios),
  };
}

// FormData -> objeto que valida el esquema (lo usa la Server Action)
export function leerFormularioEditarSala(formData: FormData): Record<string, unknown> {
  const texto = (campo: string) => String(formData.get(campo) ?? '');
  return {
    salaId: texto('salaId').trim(),
    ...datosDeEdicion({
      nombre: texto('nombre'),
      descripcion: texto('descripcion'),
      limiteUsuarios: texto('limiteUsuarios'),
    }),
  };
}

// Valida lo escrito en el formulario de edición. `ocupados` es el número de participantes
// que hay ahora en la sala: el límite no puede bajar de ahí (lo vuelve a comprobar la base de
// datos). Devuelve un error por campo. Función pura, para llamarla al renderizar.
export function validarEdicionSala(
  valores: ValoresEdicionSala,
  ocupados: number,
): { ok: true } | { ok: false; errores: ErroresEdicionSala } {
  const r = camposEdicion.safeParse(datosDeEdicion(valores));
  const errores: ErroresEdicionSala = {};
  if (!r.success) {
    for (const problema of r.error.issues) {
      const campo = String(problema.path[0]) as CampoEdicionSala;
      if (!(campo in errores)) errores[campo] = problema.message;
    }
  } else if (r.data.limiteUsuarios < ocupados) {
    errores.limiteUsuarios = `No puede ser menor que los participantes actuales (${ocupados}).`;
  }
  return Object.keys(errores).length === 0 ? { ok: true } : { ok: false, errores };
}