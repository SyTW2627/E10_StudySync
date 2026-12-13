'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

// Aprobar y rechazar lo hacen funciones de la base de datos (aprobar_solicitud_profesor y
// rechazar_solicitud_profesor): comprueban que quien llama es administrador y cambian la
// solicitud y el perfil en la misma transacción. El usuario a promocionar sale de la propia
// solicitud, nunca de lo que mande el cliente.

const MENSAJES: Record<string, string> = {
  SL000: 'No autenticado',
  SL004: 'La solicitud no existe o ya está revisada',
  SL007: 'Sin permisos',
};

function mensajeError(error: { code?: string; message: string }): string {
  return (error.code && MENSAJES[error.code]) || 'No se pudo revisar la solicitud. Inténtalo de nuevo.';
}

export async function aprobarSolicitud(
  solicitudId: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('aprobar_solicitud_profesor', {
    p_solicitud_id: solicitudId,
  });
  if (error) return { error: mensajeError(error) };

  revalidatePath('/admin');
  return { error: null };
}

export async function rechazarSolicitud(
  solicitudId: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('rechazar_solicitud_profesor', {
    p_solicitud_id: solicitudId,
  });
  if (error) return { error: mensajeError(error) };

  revalidatePath('/admin');
  return { error: null };
}
