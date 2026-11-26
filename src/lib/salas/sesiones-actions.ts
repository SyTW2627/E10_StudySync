'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { eliminarTodosLosFicherosSala } from '@/lib/ficheros/ficheros-service';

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
 * Elimina los ficheros de la sala si el usuario actual es el último participante
 * y ejecuta `salir_sala` (traspasa admin o desactiva la sala).
 */
export async function abandonarSala(salaId: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'No autenticado' };

  const { count: otrosParticipantes, error: countError } = await supabase
    .from('participantes')
    .select('perfil_id', { count: 'exact', head: true })
    .eq('sala_id', salaId)
    .neq('perfil_id', user.id);

  if (countError) return { error: countError.message };

  if ((otrosParticipantes ?? 0) === 0) {
    const resLimpieza = await eliminarTodosLosFicherosSala(supabase, salaId);
    if (resLimpieza.error) {
      console.error('Error al limpiar ficheros de la sala vacía:', resLimpieza.error);
    }
  }

  const { error: salirError } = await supabase.rpc('salir_sala', {
    p_sala_id: salaId,
  });

  if (salirError) return { error: salirError.message };

  revalidatePath('/');
  revalidatePath('/history');
  revalidatePath('/logros');

  return { ok: true as const };
}