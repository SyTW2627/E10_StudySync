import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import SalaEstudioClient from '../../../components/salas/SalaEstudioClient';
import { listarFicherosSala } from '@/lib/ficheros/ficheros-service';

export default async function SalaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: sala, error } = await supabase
    .from('salas')
    .select(`
      id,
      nombre,
      tipo,
      activa,
      limite_usuarios,
      creator_id,
      codigo_acceso,
      asignaturas ( id, nombre )
    `)
    .eq('id', id)
    .single();

  if (error || !sala || !sala.activa) {
    redirect('/');
  }

  const { data: participacion } = await supabase
    .from('participantes')
    .select('perfil_id, rol')
    .eq('sala_id', sala.id)
    .eq('perfil_id', user.id)
    .maybeSingle();

  if (!participacion) {
    redirect('/');
  }

  const resFicheros = await listarFicherosSala(supabase, sala.id);

  const [
    { data: creadorPerfil },
    { data: miPerfil },
    { data: pomodoro },
    { data: adminActualRow },
  ] = await Promise.all([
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
    supabase
      .from('pomodoro')
      .select(
        'sala_id, fase, ciclo, en_marcha, inicio_ts, segundos_transcurridos, minutos_estudio, minutos_descanso_corto, minutos_descanso_largo'
      )
      .eq('sala_id', sala.id)
      .single(),
    supabase
      .from('participantes')
      .select('perfil_id')
      .eq('sala_id', sala.id)
      .eq('rol', 'admin')
      .limit(1)
      .maybeSingle(),
  ]);

  const miNombre = miPerfil?.nombre || user.email?.split('@')[0] || 'Estudiante';
  const esAdminInicial =
    participacion.rol === 'admin' || sala.creator_id === user.id;

  let nombreAdminInicial = creadorPerfil?.nombre ?? 'usuario';
  if (adminActualRow?.perfil_id) {
    if (adminActualRow.perfil_id === user.id) {
      nombreAdminInicial = miNombre;
    } else if (adminActualRow.perfil_id !== sala.creator_id) {
      const { data: adminPerfil } = await supabase
        .from('perfiles')
        .select('nombre')
        .eq('id', adminActualRow.perfil_id)
        .maybeSingle();
      if (adminPerfil?.nombre) {
        nombreAdminInicial = adminPerfil.nombre;
      }
    }
  }

  const asignaturaId = (sala.asignaturas as any)?.id ?? null;

  const esFavorita = asignaturaId
    ? await supabase
        .from('favoritos_asignaturas')
        .select('asignatura_id')
        .eq('user_id', user.id)
        .eq('asignatura_id', asignaturaId)
        .maybeSingle()
        .then(({ data }) => data !== null)
    : false;

  const datosSala = {
    id: sala.id,
    nombre: sala.nombre,
    tipo: sala.tipo,
    limiteUsuarios: sala.limite_usuarios,
    asignatura: (sala.asignaturas as any)?.nombre ?? 'Sin asignatura',
    asignaturaId: asignaturaId,
    creador: creadorPerfil?.nombre ?? 'usuario',
    codigoAcceso: sala.codigo_acceso ?? undefined,
  };

  const pomodoroInicial = pomodoro ?? {
    sala_id: sala.id,
    fase: 'estudio' as const,
    ciclo: 0,
    en_marcha: false,
    inicio_ts: null,
    segundos_transcurridos: 0,
    minutos_estudio: 25,
    minutos_descanso_corto: 5,
    minutos_descanso_largo: 15,
  };

  return (
    <div className="min-h-screen bg-background">
      <SalaEstudioClient
        sala={datosSala}
        nombreUsuario={miNombre}
        esAdmin={esAdminInicial}
        nombreAdmin={nombreAdminInicial}
        pomodoroInicial={pomodoroInicial}
        esFavorita={esFavorita}
        userId={user.id}
        ficherosIniciales={resFicheros.data ?? []}
      />
    </div>
  );
}