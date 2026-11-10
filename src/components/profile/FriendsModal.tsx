'use client';

import { X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export type AmigoModal = {
  id: string;
  nombre: string;
  avatar_url: string | null;
  color: string;
  online: boolean;
  nombre_sala?: string;
  ultimo_activo?: string;
};

interface FriendsModalProps {
  amigos: AmigoModal[];
  onClose: () => void;
}

function iniciales(nombre: string): string {
  return nombre.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

function tiempoRelativo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1)  return 'ahora mismo';
  if (mins < 60) return `hace ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24)    return `hace ${h}h`;
  return `hace ${Math.floor(h / 24)}d`;
}

export function FriendsModal({ amigos, onClose }: FriendsModalProps) {
  const online  = amigos.filter((a) => a.online);
  const offline = amigos.filter((a) => !a.online);
  const ordenados = [...online, ...offline];

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-[#C9E4E7]/40 overflow-hidden">
          {/* Cabecera */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#C9E4E7]/60">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-[#011936]">Amigos · {amigos.length}</h2>
              {online.length > 0 && (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                  {online.length} activo{online.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-full text-[#070707]/40 hover:text-[#011936] hover:bg-[#C9E4E7]/30 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Lista */}
          <div className="max-h-[60vh] overflow-y-auto">
            {amigos.length === 0 ? (
              <p className="text-sm text-[#070707]/50 text-center py-10">
                Aún no tienes amigos en StudySync.
              </p>
            ) : (
              <ul className="divide-y divide-[#C9E4E7]/40">
                {ordenados.map((amigo) => (
                  <li
                    key={amigo.id}
                    className="flex items-center gap-3 px-5 py-3.5 hover:bg-[#FFFCF2] transition-colors"
                  >
                    {/* Avatar + dot */}
                    <div className="relative shrink-0">
                      <Avatar className="h-10 w-10 ring-2 ring-white">
                        <AvatarImage src={amigo.avatar_url ?? undefined} alt={amigo.nombre} />
                        <AvatarFallback
                          className="text-xs font-semibold text-white"
                          style={{ backgroundColor: amigo.color }}
                        >
                          {iniciales(amigo.nombre)}
                        </AvatarFallback>
                      </Avatar>
                      {amigo.online && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" />
                      )}
                    </div>

                    {/* Nombre + estado */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#011936] truncate">{amigo.nombre}</p>
                      <p className={`text-xs truncate ${amigo.online ? 'text-emerald-600 font-medium' : 'text-[#070707]/45'}`}>
                        {amigo.online
                          ? amigo.nombre_sala
                            ? `Estudiando en ${amigo.nombre_sala}`
                            : 'Estudiando ahora'
                          : amigo.ultimo_activo
                            ? `Activo ${tiempoRelativo(amigo.ultimo_activo)}`
                            : 'Sin actividad reciente'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}