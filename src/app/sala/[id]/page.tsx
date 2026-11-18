import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import SalaEstudioClient from './SalaEstudioClient';

export default async function SalaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Traemos la sala con su asignatura y el nombre del creador
  const { data: sala, error } = await supabase
    .from('salas')
    .select(`
      id,
      nombre,
      tipo,
      limite_usuarios,
      asignaturas ( nombre ),
      perfiles ( nombre )
    `)
    .eq('id', id)
    .single();

  if (error || !sala) notFound();

  // Nombre del usuario actual para el saludo del modal
  const { data: miPerfil } = await supabase
    .from('perfiles')
    .select('nombre')
    .eq('id', user.id)
    .maybeSingle();

  const datosSala = {
    id: sala.id,
    nombre: sala.nombre,
    tipo: sala.tipo,
    limiteUsuarios: sala.limite_usuarios,
    asignatura: (sala.asignaturas as any)?.nombre ?? 'Sin asignatura',
    creador: (sala.perfiles as any)?.nombre ?? 'usuario',
  };

  return (
    <SalaEstudioClient
      sala={datosSala}
      nombreUsuario={miPerfil?.nombre || user.email?.split('@')[0] || 'Estudiante'}
    />
  );
}