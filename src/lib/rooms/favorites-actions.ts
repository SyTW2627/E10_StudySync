'use server';

import { createClient } from '@/lib/supabase/server';

export async function toggleFavoritoAsignatura(
  asignaturaId: number,
  esFavorita: boolean,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'No autenticado' };

  if (esFavorita) {
    const { error } = await supabase
      .from('favoritos_asignaturas')
      .delete()
      .eq('user_id', user.id)
      .eq('asignatura_id', asignaturaId);
    return { error: error?.message ?? null };
  } else {
    const { error } = await supabase
      .from('favoritos_asignaturas')
      .insert({ user_id: user.id, asignatura_id: asignaturaId });
    return { error: error?.message ?? null };
  }
}