'use client';

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
} from '@livekit/components-react';
import { ConnectionState, MediaDeviceFailure } from 'livekit-client';
import { AlertCircle, Loader2, Mic, MicOff, Phone, PhoneOff, Volume2, X } from 'lucide-react';
import { reproducirSonidoVoz } from '@/lib/salas/sonidos-voz';

interface SesionVoz {
  token: string;
  url: string;
}

interface ControlesVozProps {
  salaId: string;
  /** Cuando pasa a true (ej. al abrir ModalSalidaSala), cuelga y deshabilita la llamada */
  desactivar?: boolean;
  /** Solo permite activar el micrófono durante fases de descanso */
  microfonoPermitido?: boolean;
}

function esErrorDeDispositivo(error: Error): boolean {
  const nombresMedia = new Set([
    'NotAllowedError',
    'PermissionDeniedError',
    'NotFoundError',
    'DevicesNotFoundError',
    'NotReadableError',
    'OverconstrainedError',
  ]);
  if (nombresMedia.has(error.name)) return true;
  return /microphone|permission|device|getUserMedia/i.test(error.message);
}

function mensajeFalloMicrofono(failure?: MediaDeviceFailure): string {
  switch (failure) {
    case MediaDeviceFailure.PermissionDenied:
      return 'Permiso de micrófono denegado: estás en modo escucha.';
    case MediaDeviceFailure.NotFound:
      return 'No se detectó micrófono: estás en modo escucha.';
    case MediaDeviceFailure.DeviceInUse:
      return 'El micrófono está en uso por otra app: estás en modo escucha.';
    default:
      return 'No se pudo acceder al micrófono: estás en modo escucha.';
  }
}

interface BarraVozActivaProps {
  microfonoPermitido: boolean;
  onColgar: () => void;
  onAviso: Dispatch<SetStateAction<string | null>>;
}

function BarraVozActiva({
  microfonoPermitido,
  onColgar,
  onAviso,
}: BarraVozActivaProps) {
  const estado = useConnectionState();
  const participantes = useParticipants();
  const { isMicrophoneEnabled, localParticipant } = useLocalParticipant();
  const [cambiandoMicro, setCambiandoMicro] = useState(false);

  // Silencia automáticamente el micrófono si termina el descanso y empieza el estudio
  useEffect(() => {
    if (!microfonoPermitido) {
      if (estado === ConnectionState.Connected && isMicrophoneEnabled) {
        void localParticipant.setMicrophoneEnabled(false).catch(() => {});
        reproducirSonidoVoz('micro_off');
        onAviso('Fase de estudio: micrófono silenciado hasta el descanso.');
      }
    } else {
      onAviso((prev) => (prev?.startsWith('Fase de estudio:') ? null : prev));
    }
  }, [microfonoPermitido, estado, isMicrophoneEnabled, localParticipant, onAviso]);

  const conectados = participantes.length;
  const hablando = participantes.filter((p) => p.isSpeaking);
  const nombresEnLlamada = participantes
    .map((p) => p.name || p.identity)
    .join(', ');

  const alternarMicrofono = async () => {
    if (cambiandoMicro) return;
    if (!microfonoPermitido) {
      onAviso('Los micrófonos solo están habilitados durante los descansos.');
      return;
    }

    setCambiandoMicro(true);
    onAviso(null);
    const nuevoEstado = !isMicrophoneEnabled;
    try {
      await localParticipant.setMicrophoneEnabled(nuevoEstado);
      reproducirSonidoVoz(nuevoEstado ? 'micro_on' : 'micro_off');
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        onAviso('Permiso de micrófono denegado: estás en modo escucha.');
      } else if (error.name === 'NotFoundError') {
        onAviso('No se detectó micrófono: estás en modo escucha.');
      } else {
        onAviso('No se pudo cambiar el estado del micrófono.');
      }
    } finally {
      setCambiandoMicro(false);
    }
  };

  const estaConectando =
    estado === ConnectionState.Connecting || estado === ConnectionState.Reconnecting;

  const tituloMicro = !microfonoPermitido
    ? 'Micrófono disponible solo en descansos'
    : isMicrophoneEnabled
      ? 'Silenciar micrófono'
      : 'Activar micrófono';

  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10">
      <div
        className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 px-1"
        title={nombresEnLlamada ? `En voz: ${nombresEnLlamada}` : 'Llamada de voz activa'}
      >
        {estaConectando ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          <Volume2
            className={`w-3.5 h-3.5 shrink-0 ${hablando.length > 0 ? 'animate-pulse' : ''}`}
          />
        )}
        <span className="hidden lg:inline max-w-[140px] truncate">
          {estaConectando
            ? 'Conectando...'
            : hablando.length > 0
              ? `${hablando[0].name || 'Alguien'} habla`
              : `${conectados} en voz`}
        </span>
        <span className="lg:hidden">{estaConectando ? '...' : conectados}</span>
      </div>

      <StartAudio
        label="Activar audio"
        className="px-2 py-1 text-[11px] font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors cursor-pointer"
      />

      <button
        type="button"
        onClick={alternarMicrofono}
        disabled={cambiandoMicro || estaConectando || !microfonoPermitido}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          isMicrophoneEnabled && microfonoPermitido
            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/30'
            : 'bg-muted text-muted-foreground hover:text-foreground'
        }`}
        title={tituloMicro}
        aria-label={tituloMicro}
        aria-pressed={isMicrophoneEnabled && microfonoPermitido}
      >
        {isMicrophoneEnabled && microfonoPermitido ? (
          <Mic className="w-3.5 h-3.5" />
        ) : (
          <MicOff className="w-3.5 h-3.5" />
        )}
      </button>

      <button
        type="button"
        onClick={onColgar}
        className="p-1.5 rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500 hover:text-white transition-colors cursor-pointer"
        title="Salir de la llamada de voz"
        aria-label="Salir de la llamada de voz"
      >
        <PhoneOff className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function ControlesVoz({
  salaId,
  desactivar = false,
  microfonoPermitido = true,
}: ControlesVozProps) {
  const [sesionVoz, setSesionVoz] = useState<SesionVoz | null>(null);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (desactivar) {
      abortRef.current?.abort();
      setSesionVoz(null);
      setCargando(false);
    }
  }, [desactivar]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Al cambiar de fase (o al entrar en la llamada) se pide al servidor que aplique en LiveKit los
  // permisos de la fase actual: así el micrófono se bloquea para todos durante el estudio aunque
  // algún cliente se salte la regla. El servidor lee la fase de la base de datos.
  const enLlamada = sesionVoz !== null;
  useEffect(() => {
    if (!enLlamada) return;
    void fetch(`/api/salas/${salaId}/voz/sincronizar`, { method: 'POST' }).catch(() => {});
  }, [enLlamada, microfonoPermitido, salaId]);

  const unirseALlamada = async () => {
    if (cargando || desactivar) return;
    setCargando(true);
    setAviso(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(`/api/salas/${salaId}/voz/token`, {
        method: 'POST',
        signal: controller.signal,
      });

      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        url?: string;
        error?: string;
      };

      if (!res.ok || !body.token || !body.url) {
        setAviso(body.error ?? 'No se pudo conectar a la llamada de voz.');
        return;
      }

      if (!controller.signal.aborted) {
        setSesionVoz({ token: body.token, url: body.url });
        reproducirSonidoVoz('unirse');
        if (!microfonoPermitido) {
          setAviso('Fase de estudio: estás en modo escucha hasta el descanso.');
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setAviso('Error de red al conectar con el servidor de voz.');
    } finally {
      if (!controller.signal.aborted) {
        setCargando(false);
      }
    }
  };

  const colgar = () => {
    reproducirSonidoVoz('salir');
    setSesionVoz(null);
    setAviso(null);
  };

  return (
    <div className="relative flex items-center">
      {sesionVoz ? (
        <LiveKitRoom
          token={sesionVoz.token}
          serverUrl={sesionVoz.url}
          connect={true}
          audio={microfonoPermitido}
          video={false}
          className="flex items-center"
          onDisconnected={() => setSesionVoz(null)}
          onMediaDeviceFailure={(failure) => setAviso(mensajeFalloMicrofono(failure))}
          onError={(err) => {
            if (esErrorDeDispositivo(err)) {
              setAviso('No se pudo activar el micrófono: estás en modo escucha.');
            } else {
              setAviso('Se perdió la conexión con la llamada de voz.');
              setSesionVoz(null);
            }
          }}
        >
          <RoomAudioRenderer />
          <BarraVozActiva
            microfonoPermitido={microfonoPermitido}
            onColgar={colgar}
            onAviso={setAviso}
          />
        </LiveKitRoom>
      ) : (
        <button
          type="button"
          onClick={unirseALlamada}
          disabled={cargando || desactivar}
          className="px-3 py-2 border border-border rounded-xl hover:bg-muted text-foreground transition-colors flex items-center gap-2 text-xs font-medium cursor-pointer disabled:opacity-50"
          title="Unirse a la llamada de voz"
          aria-label="Unirse a la llamada de voz"
        >
          {cargando ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Phone className="w-4 h-4" />
          )}
          <span className="hidden md:inline">{cargando ? 'Conectando...' : 'Voz'}</span>
        </button>
      )}

      {aviso && (
        <div
          role="alert"
          className="absolute right-0 top-full mt-2 z-50 flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-500/30 bg-card text-xs text-foreground shadow-lg w-max max-w-xs"
        >
          <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{aviso}</span>
          <button
            type="button"
            onClick={() => setAviso(null)}
            className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Cerrar aviso de voz"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}