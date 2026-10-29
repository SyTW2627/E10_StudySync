// import { createClient } from '@/lib/supabase/server';
import RoomCard, { Room } from './RoomCard';

export default async function RoomsList() {
  // --- CÓDIGO DE BASE DE DATOS ---
  /*
  const supabase = await createClient();
  const { data: rooms, error } = await supabase
    .from('rooms')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error("Error cargando salas:", error);
  }
  */

  // --- ARRAY DE PRUEBA (MOCK DATA BASEADO EN EL DISEÑO) ---
  const mockRooms: Room[] = [
    {
      id: '1',
      subject: 'BASES DE DATOS',
      is_public: true,
      time_remaining: '04:12',
      room_name: 'Aula #234',
      description: 'Repaso de SQL para el parcial',
      status: 'Descansando',
      current_users: 4,
      max_users: 8,
      theme: 'primary',
    },
    {
      id: '2',
      subject: 'MATEMÁTICA DISCRETA',
      is_public: true,
      time_remaining: '18:42',
      room_name: 'Aula #898',
      description: 'Teoría de conjuntos y relaciones',
      status: 'Estudiando',
      current_users: 6,
      max_users: 10,
      theme: 'accent',
    },
    {
      id: '3',
      subject: 'CÁLCULO I',
      is_public: false,
      time_remaining: '09:15',
      room_name: 'Aula #512',
      description: 'Integrales y series de potencias',
      status: 'Estudiando',
      current_users: 3,
      max_users: 6,
      theme: 'primary',
    },
  ];

  // Cuando actives la base de datos, cambia esto a: const roomsToDisplay = rooms || mockRooms;
  const roomsToDisplay = mockRooms;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {/* Mapeo dinámico de las salas */}
      {roomsToDisplay.map((room) => (
        <RoomCard key={room.id} room={room} />
      ))}

      {/* Tarjeta estática para Crear Sala */}
      <div className="rounded-2xl border-2 border-dashed border-accent bg-accent/5 flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-accent/10 transition-colors min-h-[260px]">
        <div className="w-12 h-12 bg-accent text-accent-foreground rounded-full flex items-center justify-center mb-4">
          <span className="text-2xl leading-none font-light">+</span>
        </div>
        <h3 className="font-bold text-primary mb-2">Crear una sala nueva</h3>
        <p className="text-xs text-muted-foreground leading-relaxed px-4">
          Elige asignatura, límite de participantes y si es pública o privada.
        </p>
      </div>
    </div>
  );
}
