import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import SalaEstudioClient from '../../../components/salas/SalaEstudioClient';

export default async function SalaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: sala, error } = await supabase
    .from('salas')
    .select(`
      id,
      nombre,
      tipo,
      limite_usuarios,
      creator_id,
      asignaturas ( nombre )
    `)
    .eq('id', id)
    .single();

  if (error || !sala) {
    console.error('Error cargando sala:', error);
    notFound();
  }

  // 2. Traemos el perfil del creador y el tuyo en paralelo
  const [{ data: creadorPerfil }, { data: miPerfil }] = await Promise.all([
    supabase
      .from('perfiles')
      .select('nombre')
      .eq('id', sala.creator_id)
      .maybeSingle(),
    supabase
      .from('perfiles')
      .select('nombre')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  const datosSala = {
    id: sala.id,
    nombre: sala.nombre,
    tipo: sala.tipo,
    limiteUsuarios: sala.limite_usuarios,
    asignatura: (sala.asignaturas as any)?.nombre ?? 'Sin asignatura',
    creador: creadorPerfil?.nombre ?? 'usuario',
  };

  return (
    <SalaEstudioClient
      sala={datosSala}
      nombreUsuario={miPerfil?.nombre || user.email?.split('@')[0] || 'Estudiante'}
    />
  );
}