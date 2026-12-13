'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { limpiarFicherosSiSalaDesactivada } from '@/lib/ficheros/limpieza-servidor';

export type LogroDesbloqueado = {
  codigo: string;
  nombre: string;
  descripcion: string;
  icono: string | null;
  xp_recompensa: number;
};

export type ResumenSesion = {
  minutos: number;
  xp_minutos: number;
  xp_logros: number;
  xp_ganada: number;
  xp_anterior: number;
  xp_total: number;
  pomodoros: number;
  companeros: number;
  nuevos_logros: LogroDesbloqueado[];
};

export async function iniciarSesionSala(salaId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .rpc('iniciar_sesion_sala', { p_sala_id: salaId })
    .single();

  if (error) return { error: error.message };
  return { data };
}

/**
 * Cierra la sesión de estudio, suma XP y comprueba logros.
 * Mantiene al usuario en `participantes` para que pueda descargar los ficheros
 * desde el modal de salida antes de abandonar definitivamente la sala.
 */
export async function finalizarSesionSala(sesionId: string) {
  const supabase = await createClient();

  const { data: resumen, error: sesionError } = await supabase.rpc(
    'finalizar_sesion_sala',
    { p_sesion_id: sesionId }
  );

  if (sesionError) return { error: sesionError.message };

  revalidatePath('/');
  revalidatePath('/history');
  revalidatePath('/logros');

  return { data: resumen as ResumenSesion };
}

/**
 * Sale de la sala con `salir_sala` (traspasa el admin o, si eras el último, desactiva la sala).
 * Solo después, y solo si la sala ha quedado desactivada, se borran sus ficheros: si salir
 * fallara, los ficheros siguen ahí y tú sigues dentro.
 */
export async function abandonarSala(salaId: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'No autenticado' };

  const { error: salirError } = await supabase.rpc('salir_sala', {
    p_sala_id: salaId,
  });

  if (salirError) return { error: salirError.message };

  const resLimpieza = await limpiarFicherosSiSalaDesactivada(salaId);
  if (resLimpieza.error) {
    // No impide salir: el cron diario borra los ficheros de las salas desactivadas
    console.error('Error al limpiar los ficheros de la sala vacía:', resLimpieza.error);
  }

  revalidatePath('/');
  revalidatePath('/history');
  revalidatePath('/logros');

  return { ok: true as const };
}
