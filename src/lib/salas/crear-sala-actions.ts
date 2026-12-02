'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export type ResultadoCrearSala = {
  ok?: true;
  id?: string;
  error?: string;
  campo?: string;
};

export async function crearSala(formData: FormData): Promise<ResultadoCrearSala> {
  const nombre        = (formData.get('nombre') as string) ?? '';
  const descripcion   = (formData.get('descripcion') as string) ?? '';
  const asignatura_id = Number(formData.get('asignaturaId'));
  const tipo          = (formData.get('tipo') as string) ?? 'publica';
  const limite        = Number(formData.get('limiteUsuarios'));
  const password      = tipo === 'privada'
    ? (formData.get('password') as string | null)
    : undefined;

  if (nombre.trim().length < 3) {
    return { error: 'El nombre debe tener al menos 3 caracteres', campo: 'nombre' };
  }
  if (tipo === 'privada' && (!password || !password.trim())) {
    return { error: 'Las salas privadas requieren una contraseña', campo: 'password' };
  }

  const supabase = await createClient();

  const { data: salaId, error } = await supabase.rpc('crear_sala', {
    p_nombre:          nombre.trim(),
    p_descripcion:     descripcion.trim(),
    p_asignatura_id:   asignatura_id,
    p_tipo:            tipo,
    p_limite_usuarios: limite,
    p_password:        password ?? undefined,
  });

  if (error) {
    const code = (error as any).code as string;
    if (code === 'SL000') return { error: 'Inicia sesión para crear una sala' };
    if (code === 'SL005') return { error: error.message, campo: 'general' };
    if (code === 'SL006') return { error: 'Asignatura no válida', campo: 'asignaturaId' };
    return { error: 'No se pudo crear la sala. Inténtalo de nuevo.' };
  }

  revalidatePath('/');

  return { ok: true, id: salaId as string };
}