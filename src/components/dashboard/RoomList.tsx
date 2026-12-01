import { createClient } from '@/lib/supabase/server';
import { RoomCard } from '@/components/salas/RoomCard';
import type { SalaExplorar } from '@/components/salas/RoomCard';
import NewRoomCard from './NewRoomCard';

interface Props {
  asignaturaIds?: number[];
  modo?: 'favoritos' | 'recomendadas';
}

const SALA_SELECT = `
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
`;

export async function RoomsList({ asignaturaIds = [], modo = 'recomendadas' }: Props) {
  const supabase = await createClient();

  let query = supabase
    .from('salas')
    .select(SALA_SELECT)
    .eq('activa', true);

  if (modo === 'favoritos' && asignaturaIds.length > 0) {
    query = query.in('asignatura_id', asignaturaIds.map(Number));
  }

  const { data: salasData, error } = await query
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    console.error('[RoomsList] error:', error.message);
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No se pudieron cargar las salas.
      </p>
    );
  }

  let salas = (salasData ?? []) as unknown as SalaExplorar[];

  // Si modo favoritos no encuentra salas en las asignaturas favoritas,
  // mostrar salas públicas como fallback
  if (salas.length === 0 && modo === 'favoritos') {
    const { data: fallback } = await supabase
      .from('salas')
      .select(SALA_SELECT)
      .eq('activa', true)
      .eq('tipo', 'publica')
      .order('created_at', { ascending: false })
      .limit(20);
    salas = (fallback ?? []) as unknown as SalaExplorar[];
  }

  if (modo === 'recomendadas' || (modo === 'favoritos' && salas.length > 0)) {
    salas = [...salas].sort((a, b) => {
      const ca = (a.participantes?.[0] as any)?.count ?? 0;
      const cb = (b.participantes?.[0] as any)?.count ?? 0;
      return cb - ca;
    });
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {salas.map((sala, i) => (
        <RoomCard key={sala.id} sala={sala} />
      ))}
      <NewRoomCard />
    </div>
  );
}