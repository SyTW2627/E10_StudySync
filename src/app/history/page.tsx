"use client";

import { useState, useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight, Clock, TrendingUp, BookOpen, Loader2 } from "lucide-react";
import Header from "@/components/dashboard/Header";
import { createClient } from "@/lib/supabase/client";
import GraficaHoras, {
  type SesionFlat,
  type DatoDia,
  minutosATexto,
} from "@/components/history/HoursChart";

type PeriodoVista = "semana" | "mes" | "cuatrimestre";

type SesionRaw = {
  id: string;
  sala_id: string | null;
  entrada: string;
  salida: string;
  minutos: number;
  salas: {
    nombre: string;
    asignaturas: { id: number; nombre: string; codigo: string } | null;
  } | null;
};

const OBJETIVO_DIARIO_MIN = 120;

const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const MESES_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function minutosAHoras(min: number): string {
  return (min / 60).toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function inicioSemanaLunes(d: Date): Date {
  const dia = new Date(d);
  dia.setHours(0, 0, 0, 0);
  const dow = dia.getDay();
  dia.setDate(dia.getDate() + (dow === 0 ? -6 : 1 - dow));
  return dia;
}

function rangoFechas(periodo: PeriodoVista, base: Date): { inicio: Date; fin: Date } {
  if (periodo === "semana") {
    const inicio = inicioSemanaLunes(base);
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);
    fin.setHours(23, 59, 59, 999);
    return { inicio, fin };
  }
  if (periodo === "mes") {
    const inicio = new Date(base.getFullYear(), base.getMonth(), 1, 0, 0, 0, 0);
    const fin = new Date(base.getFullYear(), base.getMonth() + 1, 0, 23, 59, 59, 999);
    return { inicio, fin };
  }
  // Cuatrimestre universitario 
  const mes = base.getMonth();
  let iMes: number, iAno: number;
  if (mes >= 8) { iMes = 8; iAno = base.getFullYear(); }
  else if (mes === 0) { iMes = 8; iAno = base.getFullYear() - 1; }
  else if (mes >= 1 && mes <= 5) { iMes = 1; iAno = base.getFullYear(); }
  else { iMes = 6; iAno = base.getFullYear(); }
  const inicio = new Date(iAno, iMes, 1, 0, 0, 0, 0);
  const fin = new Date(iAno, iMes + 5, 0, 23, 59, 59, 999);
  return { inicio, fin };
}

function avanzarPeriodo(periodo: PeriodoVista, base: Date, delta: number): Date {
  const d = new Date(base);
  if (periodo === "semana") d.setDate(d.getDate() + delta * 7);
  else if (periodo === "mes") d.setMonth(d.getMonth() + delta);
  else d.setMonth(d.getMonth() + delta * 5);
  return d;
}

function labelRango(periodo: PeriodoVista, base: Date): string {
  const { inicio, fin } = rangoFechas(periodo, base);
  if (periodo === "semana") {
    const dI = inicio.getDate(), dF = fin.getDate();
    const mI = MESES_ES[inicio.getMonth()].slice(0, 3);
    const mF = MESES_ES[fin.getMonth()].slice(0, 3);
    const y = fin.getFullYear();
    return inicio.getMonth() === fin.getMonth()
      ? `${dI} – ${dF} ${mI} ${y}`
      : `${dI} ${mI} – ${dF} ${mF} ${y}`;
  }
  if (periodo === "mes") {
    const m = MESES_ES[inicio.getMonth()];
    return `${m[0].toUpperCase() + m.slice(1)} ${inicio.getFullYear()}`;
  }
  const mI = MESES_ES[inicio.getMonth()].slice(0, 3);
  const mF = MESES_ES[fin.getMonth()].slice(0, 3);
  return `${mI[0].toUpperCase() + mI.slice(1)} – ${mF} ${fin.getFullYear()}`;
}

function mismoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function HistoryPage() {
  const [sesiones, setSesiones] = useState<SesionFlat[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState<PeriodoVista>("semana");
  const [fechaBase, setFechaBase] = useState<Date>(() => new Date());

  useEffect(() => {
    async function fetchSesiones() {
      const supabase = createClient();
      const unAnoAtras = new Date();
      unAnoAtras.setFullYear(unAnoAtras.getFullYear() - 1);

      const { data } = await supabase
        .from("sesiones")
        .select(`
          id, sala_id, entrada, salida, minutos,
          salas (
            nombre,
            asignaturas (id, nombre, codigo)
          )
        `)
        .not("salida", "is", null)
        .not("minutos", "is", null)
        .gte("entrada", unAnoAtras.toISOString())
        .order("entrada", { ascending: false });

      if (data) {
        setSesiones(
          (data as unknown as SesionRaw[]).map((s) => ({
            id: s.id,
            sala_id: s.sala_id,
            sala_nombre: s.salas?.nombre ?? null,
            asignatura_id: s.salas?.asignaturas?.id ?? null,
            asignatura_nombre: s.salas?.asignaturas?.nombre ?? null,
            entrada: new Date(s.entrada),
            minutos: s.minutos,
          }))
        );
      }
      setLoading(false);
    }
    fetchSesiones();
  }, []);

  const { inicio, fin } = useMemo(
    () => rangoFechas(periodo, fechaBase),
    [periodo, fechaBase]
  );

  const sesionesPeriodo = useMemo(
    () => sesiones.filter((s) => s.entrada >= inicio && s.entrada <= fin),
    [sesiones, inicio, fin]
  );

  const datosDias = useMemo((): DatoDia[] => {
    const hoy = new Date();

    if (periodo === "semana") {
      return Array.from({ length: 7 }, (_, i) => {
        const fecha = new Date(inicio);
        fecha.setDate(inicio.getDate() + i);
        const sesDelDia = sesionesPeriodo.filter((s) => mismoDia(s.entrada, fecha));
        const minutos = sesDelDia.reduce((a, s) => a + s.minutos, 0);
        return {
          label: DIAS_CORTOS[i],
          fecha,
          minutos,
          sesionTop: sesDelDia.sort((a, b) => b.minutos - a.minutos)[0] ?? null,
          esHoy: mismoDia(fecha, hoy),
        };
      });
    }

    if (periodo === "mes") {
      const diasMes = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0).getDate();
      return Array.from({ length: diasMes }, (_, i) => {
        const fecha = new Date(inicio.getFullYear(), inicio.getMonth(), i + 1);
        const sesDelDia = sesionesPeriodo.filter((s) => mismoDia(s.entrada, fecha));
        const minutos = sesDelDia.reduce((a, s) => a + s.minutos, 0);
        return {
          label: String(i + 1),
          fecha,
          minutos,
          sesionTop: sesDelDia.sort((a, b) => b.minutos - a.minutos)[0] ?? null,
          esHoy: mismoDia(fecha, hoy),
        };
      });
    }

    const semanas: DatoDia[] = [];
    const cursor = new Date(inicio);
    let nSem = 1;
    while (cursor <= fin) {
      const semStart = new Date(cursor);
      const semEnd = new Date(cursor);
      semEnd.setDate(semEnd.getDate() + 6);
      semEnd.setHours(23, 59, 59, 999);
      const sesEnSem = sesionesPeriodo.filter(
        (s) => s.entrada >= semStart && s.entrada <= semEnd
      );
      const minutos = sesEnSem.reduce((a, s) => a + s.minutos, 0);
      semanas.push({
        label: `S${nSem}`,
        fecha: new Date(semStart),
        minutos,
        sesionTop: sesEnSem.sort((a, b) => b.minutos - a.minutos)[0] ?? null,
        esHoy: hoy >= semStart && hoy <= semEnd,
      });
      cursor.setDate(cursor.getDate() + 7);
      nSem++;
    }
    return semanas;
  }, [periodo, inicio, fin, sesionesPeriodo]);

  const stats = useMemo(() => {
    const totalMin = sesionesPeriodo.reduce((a, s) => a + s.minutos, 0);

    const diasPeriodo =
      periodo === "semana"
        ? 7
        : periodo === "mes"
        ? new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0).getDate()
        : Math.round((fin.getTime() - inicio.getTime()) / 86_400_000);

    const mediaMin = diasPeriodo > 0 ? Math.round(totalMin / diasPeriodo) : 0;

    const minPorAsig: Record<string, { nombre: string; min: number }> = {};
    for (const s of sesionesPeriodo) {
      if (s.asignatura_id && s.asignatura_nombre) {
        const k = String(s.asignatura_id);
        if (!minPorAsig[k]) minPorAsig[k] = { nombre: s.asignatura_nombre, min: 0 };
        minPorAsig[k].min += s.minutos;
      }
    }
    const topAsig = Object.values(minPorAsig).sort((a, b) => b.min - a.min)[0] ?? null;
    const pct = totalMin > 0 && topAsig ? Math.round((topAsig.min / totalMin) * 100) : 0;

    return { totalMin, mediaMin, topAsig, pct };
  }, [sesionesPeriodo, periodo, inicio, fin]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">

        {/* Encabezado + controles */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Historial de estudio</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Cada sesión de la que sales se guarda aquí y suma a tus logros.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            {/* Tabs semana / mes / cuatrimestre */}
            <div className="flex border border-border rounded-lg overflow-hidden text-sm">
              {(["semana", "mes", "cuatrimestre"] as PeriodoVista[]).map((p) => (
                <button
                  key={p}
                  onClick={() => { setPeriodo(p); setFechaBase(new Date()); }}
                  className={`px-3.5 py-1.5 font-medium transition-colors ${
                    periodo === p
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {p === "semana" ? "Semana" : p === "mes" ? "Mes" : "Cuatrimestre"}
                </button>
              ))}
            </div>

            {/* Navegador de fechas */}
            <div className="flex items-center gap-1 border border-border bg-card rounded-lg px-2 py-1.5">
              <button
                onClick={() => setFechaBase((d) => avanzarPeriodo(periodo, d, -1))}
                className="p-0.5 rounded hover:bg-muted transition-colors"
                aria-label="Periodo anterior"
              >
                <ChevronLeft className="w-4 h-4 text-muted-foreground" />
              </button>
              <span className="text-sm font-medium text-foreground px-2 whitespace-nowrap select-none">
                {labelRango(periodo, fechaBase)}
              </span>
              <button
                onClick={() => setFechaBase((d) => avanzarPeriodo(periodo, d, 1))}
                className="p-0.5 rounded hover:bg-muted transition-colors"
                aria-label="Periodo siguiente"
              >
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>

        {/* Gráfica + estadísticas */}
        <div className="flex flex-col lg:flex-row gap-4 mb-6">

          {/* Gráfica */}
          <div className="flex-1 min-w-0 bg-card border border-border rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-4">
              <p className="text-sm font-semibold text-foreground">
                {periodo === "cuatrimestre"
                  ? "Horas de estudio por semana"
                  : "Horas de estudio por día"}
              </p>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <svg width="20" height="4" viewBox="0 0 20 4">
                  <line
                    x1="0" y1="2" x2="20" y2="2"
                    stroke="#7c3aed" strokeWidth="1.5" strokeDasharray="4 2"
                  />
                </svg>
                Objetivo diario: {OBJETIVO_DIARIO_MIN / 60} h
              </span>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[480px] sm:min-w-0">
                <GraficaHoras datos={datosDias} objetivoMin={OBJETIVO_DIARIO_MIN} />
              </div>
            </div>
          </div>

          {/* Panel de estadísticas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-col gap-3 lg:w-56 flex-shrink-0">

            <div className="flex-1 lg:flex-none bg-card border border-border rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <span className="bg-orange-100 dark:bg-orange-900/30 p-2 rounded-lg flex-shrink-0">
                  <Clock className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground leading-tight">
                    {periodo === "semana"
                      ? "Total esta semana"
                      : periodo === "mes"
                      ? "Total este mes"
                      : "Total este cuatrimestre"}
                  </p>
                  <p className="text-xl font-bold text-foreground leading-tight mt-0.5">
                    {minutosAHoras(stats.totalMin)} h
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 lg:flex-none bg-card border border-border rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <span className="bg-violet-100 dark:bg-violet-900/30 p-2 rounded-lg flex-shrink-0">
                  <TrendingUp className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground leading-tight">Media diaria</p>
                  <p className="text-xl font-bold text-foreground leading-tight mt-0.5">
                    {minutosATexto(stats.mediaMin)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Objetivo: {minutosATexto(OBJETIVO_DIARIO_MIN)} al día
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 lg:flex-none bg-card border border-border rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <span className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg flex-shrink-0">
                  <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground leading-tight">
                    Asignatura más estudiada
                  </p>
                  {stats.topAsig ? (
                    <>
                      <p className="text-sm font-bold text-foreground leading-tight mt-0.5 truncate">
                        {stats.topAsig.nombre}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {minutosAHoras(stats.topAsig.min)} h · {stats.pct}% del total
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground mt-0.5">Sin datos</p>
                  )}
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Sesiones recientes */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">Sesiones recientes</h2>
            {sesionesPeriodo.length > 10 && (
              <button className="text-sm text-primary hover:underline font-medium flex items-center gap-1">
                Ver todas <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {sesionesPeriodo.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
              <Clock className="w-10 h-10 text-muted-foreground/25" />
              <p className="text-sm font-medium text-muted-foreground">
                No hay sesiones en este periodo
              </p>
              <p className="text-xs text-muted-foreground/60">
                Únete a una sala para empezar a registrar tu tiempo de estudio
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {["FECHA", "SALA", "ASIGNATURA", "DURACIÓN"].map((col) => (
                      <th
                        key={col}
                        className="px-5 py-3 text-left text-[11px] font-semibold text-muted-foreground tracking-wide whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sesionesPeriodo.slice(0, 10).map((s) => (
                    <tr
                      key={s.id}
                      className="border-b border-border last:border-0 hover:bg-muted/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-muted-foreground whitespace-nowrap">
                        {s.entrada
                          .toLocaleDateString("es-ES", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })
                          .replace(/^\w/, (c) => c.toUpperCase())}
                        {" · "}
                        {s.entrada.toLocaleTimeString("es-ES", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="font-semibold text-foreground">
                          {s.sala_nombre ?? "Sala eliminada"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {s.asignatura_nombre ? (
                          <span className="whitespace-nowrap text-[11px] font-bold px-2.5 py-1 rounded-full bg-violet-100 text-foreground dark:bg-violet-900/40 dark:text-foreground">
                            {s.asignatura_nombre}
                          </span>
                        ) : (
                          <span className="whitespace-nowrap text-[11px] font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                            Estudio libre
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-foreground whitespace-nowrap font-medium">
                        {minutosATexto(s.minutos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
