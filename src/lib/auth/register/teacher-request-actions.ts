// src/lib/auth/solicitud-profesor-actions.ts
//
// «Solicitar ser profesor» para quien ya tiene sesión (SCRUM-80): la usa, por ejemplo, un botón
// del perfil. En el registro la solicitud se crea dentro de verificarCodigo, con la misma función.
'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { crearSolicitudProfesor } from './solicitud-profesor';
import type { ResultadoAccion } from './compartidas';

export async function solicitarSerProfesor(): Promise<ResultadoAccion> {
  const supabase = await createClient();

  // El id sale del JWT (comprobando su firma), nunca de un formulario
  const { data } = await supabase.auth.getClaims();
  const usuarioId = data?.claims?.sub;
  if (!usuarioId) return { error: 'Inicia sesión para solicitar el rol de profesor.' };

  const { data: perfil } = await supabase.from('perfiles').select('rol').eq('id', usuarioId).maybeSingle();
  if (perfil && perfil.rol !== 'alumno') {
    return { error: 'Tu cuenta ya tiene el rol de profesor o de administrador.' };
  }

  const r = await crearSolicitudProfesor(supabase, usuarioId);
  if (!r.ok) return { error: r.mensaje };

  revalidatePath('/profile');
  return { ok: true, aviso: r.yaExistia ? 'Ya tenías una solicitud pendiente de revisión.' : undefined };
}