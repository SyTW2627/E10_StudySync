"use client";

import { useState } from "react";

export type SesionFlat = {
  id: string;
  sala_id: string | null;
  sala_nombre: string | null;
  asignatura_id: number | null;
  asignatura_nombre: string | null;
  entrada: Date;
  minutos: number;
};

export type DatoDia = {
  label: string;
  fecha: Date;
  minutos: number;
  sesionTop: SesionFlat | null;
  esHoy: boolean;
};

export function minutosATexto(min: number): string {
  if (min <= 0) return "0 min";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

interface GraficaHorasProps {
  datos: DatoDia[];
  objetivoMin: number;
}

export default function HoursChart({ datos, objetivoMin }: GraficaHorasProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const maxMin = Math.max(...datos.map((d) => d.minutos), objetivoMin);
  const maxH = Math.ceil(maxMin / 60);

  const W = 760, H = 170;
  const pL = 36, pR = 12, pT = 12, pB = 28;
  const cW = W - pL - pR;
  const cH = H - pT - pB;

  const toY = (min: number) => pT + cH - (min / (maxH * 60)) * cH;
  const goalY = toY(objetivoMin);
  const slotW = cW / (datos.length || 1);
  const barW = Math.min(slotW * 0.5, 48);
  const hLabels = Array.from({ length: maxH + 1 }, (_, i) => i);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }}>
      {/* Grid + Y labels */}
      {hLabels.map((h) => {
        const y = toY(h * 60);
        return (
          <g key={h}>
            <line
              x1={pL} y1={y} x2={W - pR} y2={y}
              stroke="#888" strokeOpacity={0.12} strokeWidth={1}
            />
            <text
              x={pL - 6} y={y + 4}
              textAnchor="end" fontSize="10"
              fill="#888" opacity={0.7}
            >
              {h} h
            </text>
          </g>
        );
      })}

      {/* Goal line */}
      <line
        x1={pL} y1={goalY} x2={W - pR} y2={goalY}
        stroke="#7c3aed" strokeOpacity={0.5} strokeWidth={1.5}
        strokeDasharray="5 3"
      />

      {/* Bars */}
      {datos.map((d, i) => {
        const cx = pL + i * slotW + slotW / 2;
        const barH = (d.minutos / (maxH * 60)) * cH;
        const barX = cx - barW / 2;
        const barY = pT + cH - barH;
        const isHover = hoverIdx === i;

        return (
          <g key={i}>
            {d.esHoy && (
              <rect
                x={pL + i * slotW} y={pT}
                width={slotW} height={cH}
                fill="#8b5cf6" fillOpacity={0.07} rx={2}
              />
            )}
            {d.minutos > 0 && (
              <rect
                x={barX} y={barY}
                width={barW} height={barH}
                rx={4}
                fill={d.esHoy ? "#7c3aed" : "#8b5cf6"}
                opacity={isHover ? 1 : 0.75}
              />
            )}
            {/* Invisible hover zone */}
            <rect
              x={pL + i * slotW} y={pT}
              width={slotW} height={cH + 20}
              fill="transparent"
              style={{ cursor: d.minutos > 0 ? "pointer" : "default" }}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
            {/* X label */}
            <text
              x={cx} y={H - 4}
              textAnchor="middle" fontSize="11"
              fill={d.esHoy ? "#7c3aed" : "#888"}
              fontWeight={d.esHoy ? "700" : "400"}
            >
              {d.label}
            </text>
          </g>
        );
      })}

      {/* Tooltip */}
      {hoverIdx !== null &&
        datos[hoverIdx]?.minutos > 0 &&
        (() => {
          const d = datos[hoverIdx];
          const cx = pL + hoverIdx * slotW + slotW / 2;
          const barH = (d.minutos / (maxH * 60)) * cH;
          const hasRoom = d.sesionTop?.sala_nombre;
          const tipW = 190, tipH = hasRoom ? 60 : 40;
          const tipX = Math.max(pL, Math.min(cx - tipW / 2, W - pR - tipW));
          const tipY = pT + cH - barH - tipH - 8;

          const dateLabel = d.fecha
            .toLocaleDateString("es-ES", {
              weekday: "long",
              day: "numeric",
              month: "short",
            })
            .replace(/^\w/, (c) => c.toUpperCase());

          return (
            <g pointerEvents="none">
              <rect
                x={tipX} y={tipY} width={tipW} height={tipH}
                rx={8} fill="#1e1b4b" fillOpacity={0.95}
              />
              <text x={tipX + 10} y={tipY + 17} fontSize="11" fontWeight="600" fill="white">
                {dateLabel}
              </text>
              <text x={tipX + 10} y={tipY + 32} fontSize="10" fill="#c4b5fd">
                {minutosATexto(d.minutos)}
              </text>
              {hasRoom && (
                <text x={tipX + 10} y={tipY + 48} fontSize="9" fill="#a78bfa">
                  {d.sesionTop!.sala_nombre}
                  {d.sesionTop!.asignatura_nombre
                    ? ` · ${d.sesionTop!.asignatura_nombre}`
                    : ""}
                </text>
              )}
            </g>
          );
        })()}
    </svg>
  );
}
