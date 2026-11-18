'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function iniciarSesionSala(salaId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: 'Sin sesión' };

  const { data: sesionAbierta } = await supabase
    .from('sesiones')
    .select('id, entrada')
    .eq('user_id', user.id)
    .eq('sala_id', salaId)
    .is('salida', null)
    .order('entrada', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sesionAbierta) {
    return { data: sesionAbierta };
  }

  const { data, error } = await supabase
    .from('sesiones')
    .insert({
      user_id: user.id,
      sala_id: salaId,
      last_heartbeat: new Date().toISOString(),
    })
    .select('id, entrada')
    .single();

  if (error) return { error: error.message };
  return { data };
}

export async function finalizarSesionSala(sesionId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: 'Sin sesión' };

  const { data: sesion, error: fetchError } = await supabase
    .from('sesiones')
    .select('entrada')
    .eq('id', sesionId)
    .eq('user_id', user.id)
    .single();

  if (fetchError || !sesion) return { error: 'Sesión no encontrada' };

  const ahora = new Date();
  const entrada = new Date(sesion.entrada);
  const minutos = Math.max(0, Math.floor((ahora.getTime() - entrada.getTime()) / 60000));

  const { error } = await supabase
    .from('sesiones')
    .update({
      salida: ahora.toISOString(),
      minutos,
    })
    .eq('id', sesionId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/historial');
  return { data: { minutos } };
}