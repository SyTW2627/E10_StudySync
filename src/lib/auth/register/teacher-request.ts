// src/lib/auth/solicitud-profesor.ts
//
// Crea la solicitud para ser profesor (SCRUM-80). NO es una Server Action: es una función que
// reciben las acciones con su cliente de Supabase, para que la usen a la vez el registro (justo
// después de verificar el código) y el botón de «solicitar» del perfil.
//
// Hace falta SESIÓN: la política de la tabla solo deja insertar a quien está autenticado y a su
// propio nombre, y por columnas solo se puede indicar user_id (el estado nace «pendiente» y
// revisado_por vacío). Por eso no puede llamarse en el paso 1 del registro, antes de verificar.
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export type ResultadoSolicitud =
  | { ok: true; yaExistia: boolean }
  | { ok: false; mensaje: string };

export async function crearSolicitudProfesor(
  supabase: SupabaseClient<Database>,
  usuarioId: string,
): Promise<ResultadoSolicitud> {
  const { error } = await supabase.from('solicitudes_profesor').insert({ user_id: usuarioId });

  if (!error) return { ok: true, yaExistia: false };

  // 23505: el índice único parcial solo admite UNA solicitud pendiente por usuario
  if (error.code === '23505') return { ok: true, yaExistia: true };

  console.error('[crearSolicitudProfesor] falló:', error.code, error.message);
  return { ok: false, mensaje: 'No se pudo registrar tu solicitud de profesor.' };
}