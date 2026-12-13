// Borrado de los ficheros de una sala desde el servidor, con la clave de servicio.
//
// Hace falta la clave de servicio porque en los dos casos el usuario ya no puede hacerlo con su
// sesión: tras salir de la sala ya no es participante (el RLS de Storage no le deja leer ni
// borrar), y tras borrar la sala ya no quedan filas en public.ficheros. Por eso se borra la
// carpeta entera de la sala en Storage ({salaId}/...), sin depender de esas filas.
//
// Solo para el servidor: no importar desde componentes de cliente.
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET_FICHEROS } from '@/lib/ficheros/validaciones';

const TAMANO_PAGINA = 1000;

type Resultado = { eliminados: number; error?: string };

/** Borra todos los objetos de la carpeta {salaId}/ del bucket de ficheros */
async function vaciarCarpetaSala(admin: SupabaseClient, salaId: string): Promise<Resultado> {
  let eliminados = 0;

  // Se lista y se borra por páginas hasta que la carpeta queda vacía
  for (;;) {
    const { data: objetos, error: errorListado } = await admin.storage
      .from(BUCKET_FICHEROS)
      .list(salaId, { limit: TAMANO_PAGINA });

    if (errorListado) return { eliminados, error: errorListado.message };
    if (!objetos || objetos.length === 0) return { eliminados };

    const rutas = objetos.map((o) => `${salaId}/${o.name}`);
    const { error: errorBorrado } = await admin.storage.from(BUCKET_FICHEROS).remove(rutas);
    if (errorBorrado) return { eliminados, error: errorBorrado.message };

    eliminados += rutas.length;
    if (objetos.length < TAMANO_PAGINA) return { eliminados };
  }
}

function clienteAdmin(): { admin?: SupabaseClient; error?: string } {
  try {
    return { admin: createAdminClient() };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Falta la configuración de Supabase' };
  }
}

/**
 * Tras salir de una sala: si la sala ha quedado desactivada (se fue el último), borra sus
 * ficheros de Storage y de public.ficheros. Si sigue activa no toca nada.
 */
export async function limpiarFicherosSiSalaDesactivada(salaId: string): Promise<Resultado> {
  const { admin, error } = clienteAdmin();
  if (!admin) return { eliminados: 0, error };

  const { data: sala, error: errorSala } = await admin
    .from('salas')
    .select('activa')
    .eq('id', salaId)
    .maybeSingle();

  if (errorSala) return { eliminados: 0, error: errorSala.message };
  if (sala?.activa) return { eliminados: 0 };

  const resultado = await vaciarCarpetaSala(admin, salaId);
  if (resultado.error) return resultado;

  const { error: errorFilas } = await admin.from('ficheros').delete().eq('sala_id', salaId);
  if (errorFilas) return { ...resultado, error: errorFilas.message };

  return resultado;
}

/** Tras borrar una sala: sus filas de ficheros se fueron en cascada; falta vaciar Storage */
export async function limpiarFicherosSalaEliminada(salaId: string): Promise<Resultado> {
  const { admin, error } = clienteAdmin();
  if (!admin) return { eliminados: 0, error };
  return vaciarCarpetaSala(admin, salaId);
}
