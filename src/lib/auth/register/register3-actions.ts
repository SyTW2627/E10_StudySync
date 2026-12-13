'use server';

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ResultadoAccion } from "./compartidas";

export async function guardarGrado(formData: FormData): Promise<ResultadoAccion> {
  const gradoId = Number(formData.get('grado_id'));
  const curso = Number(formData.get('curso'));
  if (!gradoId || !curso) {
    return { error: 'Selecciona un grado y un curso para continuar.' };
  }

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: 'No hay sesión activa. Vuelve a iniciar el proceso.' };
  }

  const { error } = await supabase
    .from('perfiles')
    .update({ grado_id: gradoId, curso })
    .eq('id', user.id);

  if (error) {
    return { error: 'No se pudo guardar el grado. Inténtalo de nuevo.' };
  }

  redirect('/');
}