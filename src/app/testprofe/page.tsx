// TEMPORAL: solo para probar la solicitud de profesor. NO SE SUBE: borrar antes del commit.
// Uso: iniciar sesión (por ejemplo como profetest) y abrir http://localhost:3000/prueba-profesor
import { createClient } from '@/lib/supabase/server';
import BotonSolicitar from './BotonSolicitar';

export default async function PruebaProfesor() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const usuarioId = claims?.claims?.sub;

  const { data: perfil } = usuarioId
    ? await supabase.from('perfiles').select('nombre, rol').eq('id', usuarioId).maybeSingle()
    : { data: null };

  // El RLS solo deja ver las solicitudes propias
  const { data: solicitudes } = await supabase
    .from('solicitudes_profesor')
    .select('id, estado, created_at')
    .order('created_at', { ascending: false });

  return (
    <main className="mx-auto max-w-lg space-y-6 p-8">
      <h1 className="text-xl font-semibold">Prueba: solicitud de profesor</h1>
      <p className="text-sm">
        Sesión de <strong>{perfil?.nombre ?? 'nadie'}</strong> · rol actual: <strong>{perfil?.rol ?? '—'}</strong>
      </p>
      <BotonSolicitar />
      <section>
        <h2 className="font-semibold">Mis solicitudes ({solicitudes?.length ?? 0})</h2>
        <ul className="text-sm">
          {solicitudes?.map((s) => (
            <li key={s.id}>{s.estado} · {new Date(s.created_at).toLocaleString('es-ES')}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}