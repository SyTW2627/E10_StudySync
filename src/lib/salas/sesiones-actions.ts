'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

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

export async function finalizarSesionSala(sesionId: string, salaId: string) {
  const supabase = await createClient();

  // 1. Cerramos la sesión, sumamos XP y comprobamos nuevos logros (antes de borrar de participantes)
  const { data: resumen, error: sesionError } = await supabase.rpc(
    'finalizar_sesion_sala',
    { p_sesion_id: sesionId }
  );

  if (sesionError) return { error: sesionError.message };

  // 2. Sacamos al usuario de participantes (traspasa admin o desactiva la sala)
  const { error: salirError } = await supabase.rpc('salir_sala', {
    p_sala_id: salaId,
  });

  if (salirError) return { error: salirError.message };

  revalidatePath('/');
  revalidatePath('/historial');
  revalidatePath('/logros');

  return { data: resumen as ResumenSesion };
}