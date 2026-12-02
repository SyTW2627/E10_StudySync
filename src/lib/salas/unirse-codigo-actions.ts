'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export type ResultadoUnirseCodigo = {
  error?: string;
};

export async function unirseConCodigo(
  _prev: ResultadoUnirseCodigo,
  formData: FormData
): Promise<ResultadoUnirseCodigo> {
  const supabase = await createClient();
  const codigo = ((formData.get('codigo') as string) ?? '').trim().toUpperCase();

  if (!codigo) return { error: 'Introduce un código' };

  const { data, error } = await supabase.rpc('unirse_sala_por_codigo', {
    p_codigo: codigo,
  } as any);

  if (error) {
    const code = (error as any).code as string;
    if (code === 'SL000') return { error: 'Debes iniciar sesión' };
    if (code === 'SL010') return { error: 'Código inválido o sala no disponible' };
    if (code === 'SL011') return { error: 'La sala está llena' };
    return { error: 'Error inesperado' };
  }

  redirect(`/sala/${(data as any).sala_id}`);
}