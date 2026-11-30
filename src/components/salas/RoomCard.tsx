"use client";

import { useRouter } from "next/navigation";
import { Users, Lock, Unlock, BadgeCheck } from "lucide-react";
import type { FasePomodoro, TipoSala } from "@/types/domain";

export type PomodoroData = {
  fase: FasePomodoro;
  en_marcha: boolean;
  inicio_ts: string | null;
  segundos_transcurridos: number;
  minutos_estudio: number;
  minutos_descanso_corto: number;
  minutos_descanso_largo: number;
};

export type SalaExplorar = {
  id: string;
  nombre: string;
  descripcion: string | null;
  tipo: TipoSala;
  limite_usuarios: number;
  verificada: boolean;
  asignatura_id: number;
  asignaturas: {
    id: number;
    nombre: string;
    codigo: string;
    grado_id: number;
    grados: { id: number; nombre: string };
  };
  participantes: { count: number }[];
  pomodoro: PomodoroData | PomodoroData[] | null;
};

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

export function getPom(sala: SalaExplorar): PomodoroData | null {
  if (!sala.pomodoro) return null;
  return Array.isArray(sala.pomodoro) ? sala.pomodoro[0] ?? null : sala.pomodoro;
}

export function getCount(sala: SalaExplorar): number {
  return sala.participantes?.[0]?.count ?? 0;
}

const GRADIENTS = [
  "from-violet-600 to-violet-800",
  "from-blue-600 to-blue-800",
  "from-emerald-600 to-emerald-800",
  "from-amber-600 to-amber-700",
  "from-rose-600 to-rose-800",
  "from-cyan-600 to-cyan-800",
  "from-indigo-600 to-indigo-800",
  "from-pink-600 to-pink-800",
];

function gradiente(asignaturaId: number): string {
  return GRADIENTS[asignaturaId % GRADIENTS.length];
}

function calcularRestante(pom: PomodoroData): string {
  const totalSeg =
    (pom.fase === "estudio"
      ? pom.minutos_estudio
      : pom.fase === "descanso_corto"
      ? pom.minutos_descanso_corto
      : pom.minutos_descanso_largo) * 60;

  let transcurridos = pom.segundos_transcurridos;
  if (pom.en_marcha && pom.inicio_ts) {
    const extra = Math.floor(
      (Date.now() - new Date(pom.inicio_ts).getTime()) / 1000
    );
    transcurridos += extra;
  }

  const restante = Math.max(0, totalSeg - transcurridos);
  const min = Math.floor(restante / 60).toString().padStart(2, "0");
  const seg = (restante % 60).toString().padStart(2, "0");
  return `${min}:${seg}`;
}

export function RoomCard({ sala, indice }: { sala: SalaExplorar; indice?: number }) {
  const router = useRouter();
  const pom = getPom(sala);
  const numParticipantes = getCount(sala);
  const llena = numParticipantes >= sala.limite_usuarios;

  const estado: "llena" | "estudiando" | "descanso" = llena
    ? "llena"
    : !pom || pom.fase === "estudio"
    ? "estudiando"
    : "descanso";

  const headerClass =
    indice !== undefined
      ? indice % 2 === 0
        ? "bg-primary text-primary-foreground"
        : "bg-accent text-accent-foreground"
      : `bg-gradient-to-br ${gradiente(sala.asignatura_id)}`;

  return (
    <div
      onClick={() => router.push(`/sala/${sala.id}`)}
      className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
    >
      {/* Header con color */}
      <div className={`${headerClass} px-5 py-4`}>
        <div className="flex items-center justify-between mb-4">
          <span className="bg-white/20 text-white text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
            {sala.asignaturas.nombre}
          </span>
          <span className="flex items-center gap-1 bg-black/20 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
            {sala.tipo === "publica" ? (
              <><Unlock className="w-3 h-3" /> Pública</>
            ) : (
              <><Lock className="w-3 h-3" /> Privada</>
            )}
          </span>
        </div>

        {/* Temporizador */}
        {pom && !llena ? (
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">
              {calcularRestante(pom)}
            </span>
            <span className="text-sm font-medium text-white/80">
              {pom.fase === "estudio" ? "para el descanso" : "para volver al estudio"}
            </span>
          </div>
        ) : (
          <div className="h-9" />
        )}
      </div>

      {/* Info de la sala */}
      <div className="p-4">
        <div className="flex items-center gap-1 mb-0.5">
          <h3 className="font-bold text-card-foreground text-sm truncate">
            {sala.nombre}
          </h3>
          {sala.verificada && (
            <span title="Sala verificada" className="shrink-0 inline-flex">
              <BadgeCheck className="w-4 h-4 text-blue-500" strokeWidth={2.5} />
            </span>
          )}
        </div>
        {sala.descripcion ? (
          <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
            {sala.descripcion}
          </p>
        ) : (
          <div className="mb-3" />
        )}

        <div className="flex items-center justify-between">
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              estado === "llena"
                ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                : estado === "estudiando"
                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
            }`}
          >
            {estado === "llena"
              ? "Llena"
              : estado === "estudiando"
              ? "Estudiando"
              : "Descansando"}
          </span>

          <span className="flex items-center gap-1 text-xs text-muted-foreground font-medium">
            <Users className="w-3.5 h-3.5" />
            {numParticipantes}/{sala.limite_usuarios}
          </span>
        </div>
      </div>
    </div>
  );
}
