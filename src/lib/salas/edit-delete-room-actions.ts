// src/lib/salas/editar-eliminar-sala-actions.ts
//
// Editar y eliminar una sala (SCRUM-55). No hacen falta funciones de la base de datos: el RLS ya
// deja editar (nombre, descripción, límite y estado) y borrar solo a quien creó la sala, y los
// permisos por columna impiden tocar el tipo, la contraseña, la asignatura o el creador.
// Un UPDATE o un DELETE que el RLS no permite NO da error: no toca ninguna fila. Por eso se pide
// .select('id') y se comprueba que hubo una: si no, o no existe o no es tuya.
// NO redirigen: el componente decide a dónde ir.
'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { limpiarFicherosSalaEliminada } from '@/lib/ficheros/limpieza-servidor';
import { editarSalaSchema, leerFormularioEditarSala, salaIdSchema } from './schemas-create-delete';

export type ResultadoSala = {
  ok?: true;
  error?: string; // mensaje para el usuario
  campo?: string; // campo del formulario al que se refiere el error, si lo hay
};

const SIN_PERMISO = 'No tienes permiso para esto, o la sala ya no existe.';

// Campos del formulario: salaId, nombre, descripcion, limiteUsuarios
export async function editarSala(formData: FormData): Promise<ResultadoSala> {
  const resultado = editarSalaSchema.safeParse(leerFormularioEditarSala(formData));
  if (!resultado.success) {
    const problema = resultado.error.issues[0];
    return { error: problema.message, campo: String(problema.path[0] ?? '') };
  }
  const d = resultado.data;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('salas')
    .update({
      nombre: d.nombre,
      descripcion: d.descripcion ?? null,
      limite_usuarios: d.limiteUsuarios,
    })
    .eq('id', d.salaId)
    .select('id'); // para saber si se tocó alguna fila

  if (error) {
    switch (error.code) {
      case 'SL007':
        // El trigger de la base de datos: el límite es menor que los participantes actuales
        return { error: error.message, campo: 'limiteUsuarios' };
      case '42501':
        return { error: SIN_PERMISO };
      default:
        console.error('[editarSala] falló:', error.code, error.message);
        return { error: 'No se pudo guardar la sala. Inténtalo de nuevo.' };
    }
  }
  if (!data || data.length === 0) return { error: SIN_PERMISO };

  revalidatePath(`/salas/${d.salaId}`);
  revalidatePath('/');
  return { ok: true };
}

// Campo del formulario: salaId. Borrar la sala borra en cascada sus participantes, su Pomodoro,
// sus mensajes, su pizarra y sus filas de ficheros; los perfiles y las sesiones de estudio se
// conservan. Los archivos de Storage no se borran en cascada: se vacía la carpeta de la sala.
export async function eliminarSala(formData: FormData): Promise<ResultadoSala> {
  const id = salaIdSchema.safeParse(String(formData.get('salaId') ?? '').trim());
  if (!id.success) return { error: id.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from('salas').delete().eq('id', id.data).select('id');

  if (error) {
    console.error('[eliminarSala] falló:', error.code, error.message);
    return {
      error: error.code === '42501' ? SIN_PERMISO : 'No se pudo eliminar la sala. Inténtalo de nuevo.',
    };
  }
  if (!data || data.length === 0) return { error: SIN_PERMISO };

  const limpieza = await limpiarFicherosSalaEliminada(id.data);
  if (limpieza.error) {
    // La sala ya está borrada: no se informa al usuario, solo queda basura en Storage
    console.error('[eliminarSala] no se pudieron borrar los ficheros:', limpieza.error);
  }

  revalidatePath(`/salas/${id.data}`);
  revalidatePath('/');
  return { ok: true };
}