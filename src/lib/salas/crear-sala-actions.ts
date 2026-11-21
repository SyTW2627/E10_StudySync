// src/lib/salas/crear-sala-actions.ts
//
// Crear sala (SCRUM-52). Valida con Zod y llama a la función crear_sala de la base de datos,
// que hashea la contraseña, valida otra vez y crea la sala (el trigger alta_sala deja listo
// su Pomodoro y al creador como administrador).
// NO redirige: devuelve el id de la sala y el componente decide a dónde ir.
'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { crearSalaSchema, leerFormularioCrearSala } from './schemas';

export type ResultadoCrearSala = {
  ok?: true;
  id?: string; // id de la sala creada
  error?: string; // mensaje para el usuario
  campo?: string; // campo del formulario al que se refiere el error, si lo hay
};

export async function crearSala(formData: FormData): Promise<ResultadoCrearSala> {
  const resultado = crearSalaSchema.safeParse(leerFormularioCrearSala(formData));
  if (!resultado.success) {
    const problema = resultado.error.issues[0];
    return { error: problema.message, campo: String(problema.path[0] ?? '') };
  }
  const d = resultado.data;

  const supabase = await createClient();
  // Los nombres de los parámetros son los de la función crear_sala de la base de datos
  const { data: salaId, error } = await supabase.rpc('crear_sala', {
    p_nombre: d.nombre,
    p_descripcion: d.descripcion ?? '',
    p_asignatura_id: d.asignaturaId,
    p_tipo: d.tipo,
    p_limite_usuarios: d.limiteUsuarios,
    // En una sala pública no se envía contraseña aunque el formulario la traiga
    p_password: d.tipo === 'privada' ? d.password : undefined,
  });

  if (error) {
    switch (error.code) {
      case 'SL000':
        return { error: 'Inicia sesión para crear una sala.' };
      case 'SL005':
        // El mensaje de esta excepción lo escribe nuestra función, en español
        return { error: error.message };
      case 'SL006':
        return { error: 'La asignatura elegida no existe.', campo: 'asignaturaId' };
      default:
        console.error('[crearSala] falló:', error.code, error.message);
        return { error: 'No se pudo crear la sala. Inténtalo de nuevo.' };
    }
  }

  const usaTiemposPersonalizados =
    d.minutosEstudio !== 25 ||
    d.minutosDescansoCorto !== 5 ||
    d.minutosDescansoLargo !== 15;

  if (salaId && usaTiemposPersonalizados) {
    const { error: errorPomodoro } = await supabase.rpc('configurar_pomodoro', {
      p_sala_id: salaId,
      p_minutos_estudio: d.minutosEstudio,
      p_minutos_descanso_corto: d.minutosDescansoCorto,
      p_minutos_descanso_largo: d.minutosDescansoLargo,
    });

    if (errorPomodoro) {
      console.error(
        '[crearSala] configurar_pomodoro falló:',
        errorPomodoro.code,
        errorPomodoro.message
      );
    }
  }

  // El listado de salas (página principal) tiene que mostrar la nueva
  revalidatePath('/');
  return { ok: true, id: salaId };
}