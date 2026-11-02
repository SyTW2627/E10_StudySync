import { Globe, Lock, Users } from 'lucide-react';

export interface Room {
  id: string;
  subject: string;
  is_public: boolean;
  time_remaining: string;
  room_name: string;
  description: string;
  status: 'Estudiando' | 'Descansando';
  current_users: number;
  max_users: number;
  theme: 'primary' | 'accent';
}

export default function RoomCard({ room }: { room: Room }) {
  const isEstudiando = room.status === 'Estudiando';

  const topBg = room.theme === 'accent' ? 'bg-accent' : 'bg-primary';

  return (
    <div className="flex flex-col rounded-2xl border border-border overflow-hidden bg-card shadow-sm hover:shadow-md transition-shadow h-full">
      <div className={`${topBg} text-primary-foreground p-5`}>
        <div className="flex justify-between items-center mb-6">
          <span className="text-[10px] font-bold tracking-wider uppercase bg-white/20 px-2 py-1 rounded">
            {room.subject}
          </span>
          <div className="flex items-center gap-1 text-xs font-medium">
            {room.is_public ? (
              <Globe className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            {room.is_public ? 'Pública' : 'Privada'}
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-extrabold">{room.time_remaining}</span>
          <span className="text-sm font-medium opacity-80">
            {isEstudiando ? 'para el descanso' : 'para volver al estudio'}
          </span>
        </div>
      </div>

      <div className="p-5 flex flex-col flex-1 justify-between">
        <div className="mb-6">
          <h3 className="font-bold text-foreground text-lg mb-1">
            {room.room_name}
          </h3>
          <p className="text-sm text-muted-foreground line-clamp-1">
            {room.description}
          </p>
        </div>

        <div className="flex justify-between items-center">
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 
            ${isEstudiando ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${isEstudiando ? 'bg-rose-500' : 'bg-emerald-500'}`}
            ></span>
            {room.status}
          </span>

          <div className="flex items-center gap-1.5 text-muted-foreground text-sm font-medium">
            <Users className="w-4 h-4" />
            {room.current_users}/{room.max_users}
          </div>
        </div>
      </div>
    </div>
  );
}
