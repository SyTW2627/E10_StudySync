'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Flame,
  FolderArchive,
  Loader2,
  Moon,
  Star,
  Sunrise,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import type { ResumenSesion } from '@/lib/salas/sesiones-actions';
import {
  descargarTodosLosFicheros,
  type FicheroSala,
} from '@/lib/ficheros/ficheros-service';
import { formatearTamano } from '@/lib/ficheros/validaciones';
import { createClient } from '@/lib/supabase/client';

const XP_POR_NIVEL = 500;

const ICONOS_LOGRO: Record<string, React.ElementType> = {
  zap: Zap,
  sunrise: Sunrise,
  moon: Moon,
  flame: Flame,
  trophy: Trophy,
  crown: Crown,
  users: Users,
  clock: Clock,
  book: BookOpen,
  timer: Timer,
  star: Star,
  calendar: Calendar,
};

type ModalSalidaSalaProps = {
  nombreUsuario: string;
  nombreSala: string;
  resumen: ResumenSesion | null;
  errorGuardado?: string | null;
  ficheros?: FicheroSala[];
  onConfirmarSalida?: (destino: string) => Promise<void> | void;
};

function formatearDuracion(minutosTotales: number) {
  if (minutosTotales < 60) return `${minutosTotales} min`;
  const horas = Math.floor(minutosTotales / 60);
  const minutos = minutosTotales % 60;
  return minutos > 0 ? `${horas} h ${minutos} min` : `${horas} h`;
}

export default function ModalSalidaSala({
  nombreUsuario,
  nombreSala,
  resumen,
  errorGuardado,
  ficheros = [],
  onConfirmarSalida,
}: ModalSalidaSalaProps) {
  const [descargandoTodo, setDescargandoTodo] = useState(false);
  const [descargaCompletada, setDescargaCompletada] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);
  const [navegando, setNavegando] = useState(false);

  const tamanoTotal = useMemo(
    () => ficheros.reduce((acc, f) => acc + (f.tamano || 0), 0),
    [ficheros]
  );

  const minutos = resumen?.minutos ?? 0;
  const pomodoros = resumen?.pomodoros ?? 0;
  const companeros = resumen?.companeros ?? 0;
  const xpGanada = resumen?.xp_ganada ?? 0;
  const xpAnterior = resumen?.xp_anterior ?? 0;
  const xpTotal = resumen?.xp_total ?? 0;
  const nuevosLogros = resumen?.nuevos_logros ?? [];

  const nivelActual = Math.floor(xpTotal / XP_POR_NIVEL) + 1;
  const nivelAnterior = Math.floor(xpAnterior / XP_POR_NIVEL) + 1;
  const subioDeNivel = nivelActual > nivelAnterior;

  const xpEnNivelActual = xpTotal % XP_POR_NIVEL;
  const xpFaltante = XP_POR_NIVEL - xpEnNivelActual;

  const xpPreviaEnNivel = subioDeNivel
    ? 0
    : Math.max(0, xpEnNivelActual - xpGanada);
  const pctPrevio = (xpPreviaEnNivel / XP_POR_NIVEL) * 100;
  const pctGanado = Math.min(
    100 - pctPrevio,
    ((xpEnNivelActual - xpPreviaEnNivel) / XP_POR_NIVEL) * 100
  );

  const manejarDescargarTodo = async () => {
    if (descargandoTodo || ficheros.length === 0) return;
    setDescargandoTodo(true);
    setErrorDescarga(null);
    setDescargaCompletada(false);

    try {
      const supabase = createClient();
      const res = await descargarTodosLosFicheros(supabase, ficheros, nombreSala);
      if (res.error) {
        setErrorDescarga(res.error);
        return;
      }
      setDescargaCompletada(true);
    } finally {
      setDescargandoTodo(false);
    }
  };

  const manejarNavegacion = async (
    e: React.MouseEvent<HTMLAnchorElement>,
    destino: string
  ) => {
    if (!onConfirmarSalida) return;
    e.preventDefault();
    if (navegando || descargandoTodo) return;

    setNavegando(true);
    try {
      await onConfirmarSalida(destino);
    } finally {
      setNavegando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="p-7 text-center">
          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4 text-purple-700">
            <Trophy className="w-7 h-7" />
          </div>

          <h2 className="text-2xl font-black text-slate-900 mb-1">
            ¡Buena sesión, {nombreUsuario}!
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            Has salido de {nombreSala}
          </p>

          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="border border-slate-200 rounded-2xl p-3 text-left">
              <Clock className="w-4 h-4 text-purple-600 mb-1.5" />
              <div className="font-bold text-slate-900 text-sm">
                {formatearDuracion(minutos)}
              </div>
              <div className="text-[11px] text-slate-500">Tiempo estudiado</div>
            </div>
            <div className="border border-slate-200 rounded-2xl p-3 text-left">
              <Timer className="w-4 h-4 text-purple-600 mb-1.5" />
              <div className="font-bold text-slate-900 text-sm">{pomodoros}</div>
              <div className="text-[11px] text-slate-500">Pomodoros</div>
            </div>
            <div className="border border-slate-200 rounded-2xl p-3 text-left">
              <Users className="w-4 h-4 text-purple-600 mb-1.5" />
              <div className="font-bold text-slate-900 text-sm">{companeros}</div>
              <div className="text-[11px] text-slate-500">Compañeros</div>
            </div>
          </div>

          {/* Barra de XP real */}
          <div className="mb-5 text-left">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">
                  Nivel {nivelActual}
                </span>
                <span className="text-[11px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                  +{xpGanada} XP
                </span>
                {subioDeNivel && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    ¡Subiste de nivel!
                  </span>
                )}
              </div>
              <span className="text-slate-500 font-medium">
                {xpEnNivelActual} / {XP_POR_NIVEL} XP
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
              <div
                className="bg-slate-900 h-full transition-all duration-500"
                style={{ width: `${pctPrevio}%` }}
              />
              <div
                className="bg-purple-300 h-full transition-all duration-500"
                style={{ width: `${pctGanado}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Te faltan {xpFaltante} XP para llegar al nivel {nivelActual + 1}
            </p>
          </div>

          {/* Logros desbloqueados en esta sesión */}
          {nuevosLogros.length > 0 && (
            <div className="space-y-2.5 mb-5">
              {nuevosLogros.map((logro) => {
                const Icono = ICONOS_LOGRO[logro.icono ?? ''] || Star;
                return (
                  <div
                    key={logro.codigo}
                    className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 flex items-center gap-3.5 text-left"
                  >
                    <div className="w-10 h-10 bg-[#7a4b73] rounded-xl flex items-center justify-center text-white shrink-0">
                      <Icono className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold text-[#7a4b73] tracking-wider uppercase">
                          ¡Logro desbloqueado!
                        </p>
                        <span className="text-[11px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full shrink-0">
                          +{logro.xp_recompensa} XP
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{logro.nombre}</p>
                      <p className="text-xs text-slate-500">{logro.descripcion}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Descarga de ficheros de la sesión */}
          {ficheros.length > 0 && (
            <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-left">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                    <FolderArchive className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      Archivos de la sesión
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {ficheros.length}{' '}
                      {ficheros.length === 1 ? 'archivo' : 'archivos'} ·{' '}
                      {formatearTamano(tamanoTotal)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={manejarDescargarTodo}
                  disabled={descargandoTodo || navegando}
                  className="px-3 py-2 rounded-xl bg-white border border-purple-200 hover:bg-purple-50 text-purple-700 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {descargandoTodo ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Preparando...
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      Descargar todo
                    </>
                  )}
                </button>
              </div>

              <p className="text-[11px] text-slate-400 mt-2">
                Los archivos se eliminarán automáticamente cuando la sala quede vacía.
              </p>

              {descargaCompletada && (
                <p className="text-[11px] text-emerald-700 mt-1.5 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Descarga iniciada correctamente
                </p>
              )}

              {errorDescarga && (
                <p
                  role="alert"
                  className="text-[11px] text-red-600 mt-1.5 flex items-center gap-1 font-medium"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errorDescarga}
                </p>
              )}
            </div>
          )}

          <div className="flex gap-3">
            <Link
              href="/history"
              onClick={(e) => manejarNavegacion(e, '/history')}
              className="flex-1 py-2.5 text-sm font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors text-center"
            >
              Ver historial
            </Link>
            <Link
              href="/"
              onClick={(e) => manejarNavegacion(e, '/')}
              className="flex-1 py-2.5 text-sm font-bold text-white bg-[#7a4b73] rounded-xl hover:bg-[#653d5f] transition-colors flex items-center justify-center gap-1.5"
            >
              {navegando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saliendo...
                </>
              ) : (
                <>
                  Volver al inicio
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Link>
          </div>

          {errorGuardado ? (
            <p className="text-[11px] text-red-600 mt-4 flex items-center justify-center gap-1.5 font-medium">
              <AlertCircle className="w-3.5 h-3.5" />
              No se pudo guardar la sesión: {errorGuardado}
            </p>
          ) : (
            <p className="text-[11px] text-emerald-700 mt-4 flex items-center justify-center gap-1.5 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              La sesión se ha guardado en tu historial
            </p>
          )}
        </div>
      </div>
    </div>
  );
}