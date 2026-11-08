// Supabase: para cuando se conecte a BD
// import { createServerClient } from "@supabase/ssr"
// import type { Database } from "@/types/database"

// Tipos de datos que recibirá desde ProfilePage
export type ActividadDia = {
  fecha: string
  minutos: number
}

export type HoraAsignatura = {
  nombre: string
  horas: number
  color: string
}

export type Logro = {
  id: string
  icono: string
  nombre: string
  descripcion: string
  fecha: string
  desbloqueado: boolean
}

export type HeatmapStats = {
  mejor_dia: string
  franja_favorita: string
  racha_maxima: number
}

interface ProfileContentProps {
  actividad: ActividadDia[]
  horas_asignatura: HoraAsignatura[]
  logros: Logro[]
  heatmap_stats: HeatmapStats
}

// Mapa de intensidad → color
function getHeatColor(minutos: number): string {
  if (minutos === 0) return "#eeeaf8"
  if (minutos < 30)  return "#c9b8e8"
  if (minutos < 60)  return "#a98dd3"
  if (minutos < 120) return "#8b65bf"
  return "#824C71"
}

// Labels de día de la semana (L=0…D=6)
const DIA_LABELS: Record<number, string | null> = {
  0: "L",
  1: "M",
  2: "X",
  3: "J",
  4: "V",
  5: "S",
  6: "D",
}

import {CustomIcon} from '@/components/ui/custom-icon'

export function ProfileContent({
  actividad,
  horas_asignatura,
  logros,
  heatmap_stats,
}: ProfileContentProps) {
  const semanas: ActividadDia[][] = []
  for (let s = 0; s < 16; s++) {
    semanas.push(actividad.slice(s * 7, s * 7 + 7))
  }

  const totalHorasAsig = horas_asignatura.reduce((acc, a) => acc + a.horas, 0)
  const logrosDesbloqueados = logros.filter((l) => l.desbloqueado).length

  return (
    <div className="flex-1 flex flex-col gap-4 min-w-0">
      {/* Heatmap de actividad */}
      <div className="bg-card rounded-xl shadow-sm border border-[#C9E4E7]/40 p-5">
        <h2 className="text-sm font-semibold text-[#011936] mb-4">Actividad de estudio</h2>

        <div className="flex gap-4">
          {/* Grid heatmap + etiquetas */}
          <div className="flex gap-1 min-w-0">
            {/* Etiquetas de día (L, X, V, D) */}
            <div className="flex flex-col gap-1 mr-1 justify-start pt-0.5">
              {Array.from({ length: 7 }).map((_, fila) => (
                <div
                  key={fila}
                  className="h-3.5 flex items-center"
                >
                  <span className="text-[9px] text-[#070707]/40 w-3 text-right leading-none">
                    {DIA_LABELS[fila] ?? ""}
                  </span>
                </div>
              ))}
            </div>

            {/* Columnas de semanas */}
            <div className="flex gap-1 overflow-x-auto">
              {semanas.map((semana, si) => (
                <div key={si} className="flex flex-col gap-1">
                  {semana.map((dia, di) => (
                    <div
                      key={di}
                      title={`${dia.fecha}: ${Math.round(dia.minutos / 60 * 10) / 10}h`}
                      className="h-3.5 w-3.5 rounded-sm shrink-0"
                      style={{ backgroundColor: getHeatColor(dia.minutos) }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Panel de estadísticas */}
          <div className="shrink-0 flex flex-col gap-3 justify-center pl-4 border-l border-[#C9E4E7]/60">
            <HeatStat label="Mejor día" value={heatmap_stats.mejor_dia} />
            <HeatStat label="Franja favorita" value={heatmap_stats.franja_favorita} />
            <HeatStat
              label="Racha máxima"
              value={`${heatmap_stats.racha_maxima} días`}
            />
          </div>
        </div>

        {/* Leyenda */}
        <div className="flex items-center gap-1.5 mt-4">
          <span className="text-[10px] text-[#070707]/40">Menos</span>
          {["#eeeaf8", "#c9b8e8", "#a98dd3", "#8b65bf", "#824C71"].map((c) => (
            <div
              key={c}
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: c }}
            />
          ))}
          <span className="text-[10px] text-[#070707]/40">Más</span>
        </div>
      </div>

      {/* Fila inferior: Horas por asignatura + Logros */}
      <div className="grid grid-cols-2 gap-4">
        {/* Horas por asignatura */}
        <div className="bg-card rounded-xl shadow-sm border border-[#C9E4E7]/40 p-5">
          <h2 className="text-sm font-semibold text-[#011936] mb-4">
            Horas por asignatura
          </h2>
          <div className="flex flex-col gap-3">
            {horas_asignatura.map((asig) => {
              const pct = Math.round((asig.horas / totalHorasAsig) * 100)
              return (
                <div key={asig.nombre}>
                  <div className="flex justify-between text-xs text-[#070707]/70 mb-1">
                    <span className="truncate pr-2">{asig.nombre}</span>
                    <span className="shrink-0 font-medium text-[#011936]">
                      {asig.horas}h
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#eeeaf8] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: asig.color,
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Logros */}
        <div className="bg-card rounded-xl shadow-sm border border-[#C9E4E7]/40 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#011936]">
              Logros destacados
            </h2>
            <span className="text-xs text-[#824C71] font-medium">
              {logrosDesbloqueados} de {logros.length}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {logros
              .filter((l) => l.desbloqueado)
              .slice(0, 3)
              .map((logro) => (
                <div key={logro.id} className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-accent text-accent-foreground flex items-center justify-center shrink-0 shadow-sm">
                    <CustomIcon name={logro.icono as any} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#011936] truncate">
                      {logro.nombre}
                    </p>
                    <p className="text-xs text-[#070707]/50 truncate">
                      {logro.descripcion}
                    </p>
                    <p className="text-[10px] text-[#824C71] mt-0.5">{logro.fecha}</p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Subcomponente
function HeatStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-[#070707]/40 uppercase tracking-wider leading-none mb-0.5">
        {label}
      </p>
      <p className="text-sm font-semibold text-[#011936]">{value}</p>
    </div>
  )
}
