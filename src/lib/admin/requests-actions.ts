'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

async function getAdminUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase: null, adminId: null, error: 'No autenticado' };

  const { data: perfil } = await supabase
    .from('perfiles')
    .select('rol')
    .eq('id', user.id)
    .single();

  if (perfil?.rol !== 'admin') return { supabase: null, adminId: null, error: 'Sin permisos' };

  return { supabase, adminId: user.id, error: null };
}

export async function aprobarSolicitud(
  solicitudId: string,
  userId: string,
): Promise<{ error: string | null }> {
  const { supabase, adminId, error } = await getAdminUser();
  if (error || !supabase) return { error };

  const { error: e1 } = await supabase
    .from('solicitudes_profesor')
    .update({ estado: 'aprobada', revisado_por: adminId })
    .eq('id', solicitudId);
  if (e1) return { error: e1.message };

  const { error: e2 } = await supabase
    .from('perfiles')
    .update({ rol: 'profesor' })
    .eq('id', userId);
  if (e2) return { error: e2.message };

  revalidatePath('/admin');
  return { error: null };
}

export async function rechazarSolicitud(
  solicitudId: string,
): Promise<{ error: string | null }> {
  const { supabase, adminId, error } = await getAdminUser();
  if (error || !supabase) return { error };

  const { error: e } = await supabase
    .from('solicitudes_profesor')
    .update({ estado: 'rechazada', revisado_por: adminId })
    .eq('id', solicitudId);
  if (e) return { error: e.message };

  revalidatePath('/admin');
  return { error: null };
}
