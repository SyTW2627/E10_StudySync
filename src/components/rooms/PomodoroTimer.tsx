'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Crown, Pause, Play, SkipForward } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  iniciarPomodoro,
  pausarPomodoro,
  saltarFasePomodoro,
  type FasePomodoro,
  type PomodoroEstado,
} from '@/lib/salas/pomodoro-actions';

type PomodoroTimerProps = {
  salaId: string;
  pomodoroInicial: PomodoroEstado;
  esAdmin: boolean;
  nombreAdmin: string;
  onFaseChange?: (fase: FasePomodoro) => void;
};

const CONFIG_FASE: Record<
  FasePomodoro,
  { etiqueta: string; puntoColor: string; fondoCard: string }
> = {
  estudio: {
    etiqueta: 'Estudio',
    puntoColor: 'bg-emerald-400',
    fondoCard: 'bg-[#6b486b]',
  },
  descanso_corto: {
    etiqueta: 'Descanso corto',
    puntoColor: 'bg-sky-400',
    fondoCard: 'bg-[#3c5a73]',
  },
  descanso_largo: {
    etiqueta: 'Descanso largo',
    puntoColor: 'bg-amber-400',
    fondoCard: 'bg-[#3b6357]',
  },
};

function obtenerMinutosFase(estado: PomodoroEstado) {
  if (estado.fase === 'estudio') return estado.minutos_estudio;
  if (estado.fase === 'descanso_corto') return estado.minutos_descanso_corto;
  return estado.minutos_descanso_largo;
}

function calcularSegundosRestantes(estado: PomodoroEstado) {
  const totalSegundos = obtenerMinutosFase(estado) * 60;
  let transcurridos = estado.segundos_transcurridos;

  if (estado.en_marcha && estado.inicio_ts) {
    const extra = Math.max(
      0,
      Math.floor((Date.now() - new Date(estado.inicio_ts).getTime()) / 1000)
    );
    transcurridos += extra;
  }

  return Math.max(0, totalSegundos - transcurridos);
}

function formatearReloj(segundosTotales: number) {
  const minutos = Math.floor(segundosTotales / 60);
  const segundos = segundosTotales % 60;
  return `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
}

export default function PomodoroTimer({
  salaId,
  pomodoroInicial,
  esAdmin,
  nombreAdmin,
  onFaseChange,
}: PomodoroTimerProps) {
  const [estado, setEstado] = useState<PomodoroEstado>(pomodoroInicial);
  const [segundosRestantes, setSegundosRestantes] = useState(() =>
    calcularSegundosRestantes(pomodoroInicial)
  );
  const [cargando, setCargando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const autoSaltoDisparado = useRef(false);

  useEffect(() => {
    onFaseChange?.(estado.fase);
  }, [estado.fase, onFaseChange]);

  // 1. Suscripción Realtime a los cambios de la fila de esta sala
  useEffect(() => {
    const supabase = createClient();
    let activo = true;
    let canal: ReturnType<typeof supabase.channel> | null = null;

    const sincronizarDesdeBD = async () => {
      const { data } = await supabase
        .from('pomodoro')
        .select(
          'sala_id, fase, ciclo, en_marcha, inicio_ts, segundos_transcurridos, minutos_estudio, minutos_descanso_corto, minutos_descanso_largo'
        )
        .eq('sala_id', salaId)
        .single<PomodoroEstado>();

      if (activo && data) {
        setEstado(data);
        setSegundosRestantes(calcularSegundosRestantes(data));
        autoSaltoDisparado.current = false;
      }
    };

    const conectarRealtime = async () => {
      const { data } = await supabase.auth.getSession();
      if (!activo) return;

      if (data.session?.access_token) {
        supabase.realtime.setAuth(data.session.access_token);
      }

      canal = supabase
        .channel(`pomodoro-${salaId}-${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'pomodoro',
            filter: `sala_id=eq.${salaId}`,
          },
          (payload) => {
            if (!activo) return;
            const nuevoEstado = payload.new as PomodoroEstado;
            setEstado(nuevoEstado);
            setSegundosRestantes(calcularSegundosRestantes(nuevoEstado));
            autoSaltoDisparado.current = false;
          }
        )
        .subscribe((status, err) => {
          if (status === 'SUBSCRIBED') {
            sincronizarDesdeBD();
          }
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.error('[PomodoroRealtime] Error de suscripción:', status, err);
          }
        });
    };

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        sincronizarDesdeBD();
      }
    };

    conectarRealtime();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);

    return () => {
      activo = false;
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      if (canal) {
        supabase.removeChannel(canal);
      }
    };
  }, [salaId]);

  const manejarSaltarFase = useCallback(async () => {
    if (!esAdmin || cargando) return;
    setCargando(true);
    setErrorMsg(null);

    const res = await saltarFasePomodoro(salaId);
    if (res?.error) {
      setErrorMsg(res.error);
    } else if (res?.data) {
      setEstado(res.data);
      setSegundosRestantes(calcularSegundosRestantes(res.data));
      autoSaltoDisparado.current = false;
    }

    setCargando(false);
  }, [esAdmin, cargando, salaId]);

  // 2. Tic local cada 500 ms mientras en_marcha sea true
  useEffect(() => {
    const actualizar = () => {
      const restantes = calcularSegundosRestantes(estado);
      setSegundosRestantes(restantes);

      if (
        restantes === 0 &&
        estado.en_marcha &&
        esAdmin &&
        !autoSaltoDisparado.current
      ) {
        autoSaltoDisparado.current = true;
        manejarSaltarFase();
      }
    };

    actualizar();

    if (!estado.en_marcha) return;

    const intervalo = setInterval(actualizar, 500);
    return () => clearInterval(intervalo);
  }, [estado, esAdmin, manejarSaltarFase]);

  const manejarPlayPause = async () => {
    if (!esAdmin || cargando) return;
    setCargando(true);
    setErrorMsg(null);

    const res = estado.en_marcha
      ? await pausarPomodoro(salaId)
      : await iniciarPomodoro(salaId);

    if (res?.error) {
      setErrorMsg(res.error);
    } else if (res?.data) {
      setEstado(res.data);
      setSegundosRestantes(calcularSegundosRestantes(res.data));
      autoSaltoDisparado.current = false;
    }

    setCargando(false);
  };

  const config = CONFIG_FASE[estado.fase];
  const bloqueActual = (estado.ciclo % 4) + 1;

  return (
    <div
      className={`${config.fondoCard} rounded-2xl p-5 text-white shadow-lg shrink-0 transition-colors duration-300`}
    >
      <div className="flex justify-between items-center mb-3">
        <span className="inline-flex items-center gap-1.5 bg-white/95 text-slate-900 text-[11px] font-bold px-2.5 py-1 rounded-full">
          <span
            className={`w-2 h-2 rounded-full ${config.puntoColor} ${
              estado.en_marcha ? 'animate-pulse' : ''
            }`}
          />
          {config.etiqueta}
        </span>
        <span className="text-xs font-medium text-white/80">
          Bloque {bloqueActual} de 4
        </span>
      </div>

      <div className="text-[52px] font-black tracking-tight text-center leading-none my-3 tabular-nums">
        {formatearReloj(segundosRestantes)}
      </div>

      <div className="grid grid-cols-4 gap-1.5 mb-4">
        {[1, 2, 3, 4].map((bloque) => {
          const completado = bloque < bloqueActual;
          const actual = bloque === bloqueActual;
          return (
            <div
              key={bloque}
              className={`h-1.5 rounded-full transition-colors ${
                completado
                  ? 'bg-white'
                  : actual
                    ? 'bg-purple-200'
                    : 'bg-white/25'
              }`}
            />
          );
        })}
      </div>

      <div className="flex gap-2">
        <button
          onClick={manejarPlayPause}
          disabled={!esAdmin || cargando}
          className="flex-1 bg-white text-slate-900 font-bold text-sm py-2.5 rounded-xl hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {estado.en_marcha ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              Pausar
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              Iniciar
            </>
          )}
        </button>

        <button
          onClick={manejarSaltarFase}
          disabled={!esAdmin || cargando}
          title="Saltar fase"
          className="w-11 bg-white/90 text-slate-900 rounded-xl flex items-center justify-center hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {errorMsg && (
        <p className="text-[11px] text-red-200 text-center mt-2">{errorMsg}</p>
      )}

      <p className="text-[11px] text-center text-white/75 mt-3 flex items-center justify-center gap-1.5">
        <Crown className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">
          Solo @{nombreAdmin} (admin) controla el temporizador
        </span>
      </p>
    </div>
  );
}