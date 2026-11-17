"use client";

import { useRouter } from "next/navigation";
import { Users, Lock, Unlock } from "lucide-react";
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

export function TarjetaSala({ sala }: { sala: SalaExplorar }) {
  const router = useRouter();
  const pom = getPom(sala);
  const numParticipantes = getCount(sala);
  const llena = numParticipantes >= sala.limite_usuarios;

  const estado: "llena" | "estudiando" | "descanso" = llena
    ? "llena"
    : !pom || pom.fase === "estudio"
    ? "estudiando"
    : "descanso";

  return (
    <div
      onClick={() => router.push(`/sala/${sala.id}`)}
      className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
    >
      {/* Header con gradiente */}
      <div className={`bg-gradient-to-br ${gradiente(sala.asignatura_id)} px-4 py-3`}>
        <div className="flex items-center justify-between">
          <span className="bg-white/25 text-white text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
            {sala.asignaturas.codigo}
          </span>
          <span className="flex items-center gap-1 bg-black/20 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
            {sala.tipo === "publica" ? (
              <><Unlock className="w-3 h-3" /> Pública</>
            ) : (
              <><Lock className="w-3 h-3" /> Privada</>
            )}
          </span>
        </div>
      </div>

      {/* Info de la sala */}
      <div className="p-4">
        <h3 className="font-bold text-card-foreground text-sm truncate mb-0.5">
          {sala.nombre}
        </h3>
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
