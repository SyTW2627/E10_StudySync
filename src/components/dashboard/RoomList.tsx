import { createClient } from '@/lib/supabase/server';
import { RoomCard } from '@/components/salas/RoomCard';
import type { SalaExplorar } from '@/components/salas/RoomCard';
import NewRoomCard from './NewRoomCard';

export async function RoomsList() {
  const supabase = await createClient();

  const { data: salasData, error } = await supabase
    .from('salas')
    .select(`
      id,
      nombre,
      descripcion,
      tipo,
      limite_usuarios,
      verificada,
      activa,
      asignatura_id,
      asignaturas (
        id, nombre, codigo, grado_id,
        grados ( id, nombre )
      ),
      participantes ( count ),
      pomodoro (
        fase, en_marcha, inicio_ts, segundos_transcurridos,
        minutos_estudio, minutos_descanso_corto, minutos_descanso_largo
      )
    `)
    .eq('activa', true)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    console.error('Error cargando salas:', error.message);
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No se pudieron cargar las salas.
      </p>
    );
  }

  const salas = (salasData ?? []) as unknown as SalaExplorar[];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {salas.map((sala, i) => (
        <RoomCard key={sala.id} sala={sala} indice={i} />
      ))}
      <NewRoomCard />
    </div>
  );
}
