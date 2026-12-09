'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  LogOut,
} from 'lucide-react';
import {
  iniciarSesionSala,
  finalizarSesionSala,
  abandonarSala,
  type ResumenSesion,
} from '@/lib/salas/sesiones-actions';
import type { FicheroSala } from '@/lib/ficheros/ficheros-service';
import ModalSalidaSala from './ModalSalidaSala';
import { type FasePomodoro, type PomodoroEstado } from '@/lib/salas/pomodoro-actions';
import PomodoroTimer from './PomodoroTimer';
import ChatSala from './ChatSala';
import ReproductorMusica from './ReproductorMusica';
import FavoritoAsignaturaButton from './FavoriteButton';
import PanelFicheros from './PanelFicheros';
import VoiceControl from './VoiceControl';
import { createClient } from '@/lib/supabase/client';

const Whiteboard = dynamic(
  () => import('./Whiteboard'),
  { ssr: false }
);

type Props = {
  sala: {
    id: string;
    nombre: string;
    tipo: string;
    limiteUsuarios: number;
    asignatura: string;
    asignaturaId: number | null;
    creador: string;
    codigoAcceso?: string | null;
  };
  nombreUsuario: string;
  esAdmin: boolean;
  nombreAdmin?: string;
  pomodoroInicial: PomodoroEstado;
  esFavorita: boolean;
  userId: string;
  ficherosIniciales?: FicheroSala[];
};

function getInitiales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(n => n[0]?.toUpperCase() ?? '')
    .join('');
}

const COLORES_AVATAR = [
  'bg-purple-500/20 text-purple-400',
  'bg-emerald-500/20 text-emerald-400',
  'bg-amber-500/20 text-amber-400',
  'bg-blue-500/20 text-blue-400',
  'bg-rose-500/20 text-rose-400',
];

export default function SalaEstudioClient({
  sala,
  nombreUsuario,
  esAdmin,
  nombreAdmin,
  pomodoroInicial,
  esFavorita,
  userId,
  ficherosIniciales = [],
}: Props) {
  const router = useRouter();
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [esAdminActual, setEsAdminActual] = useState(esAdmin);
  const [nombreAdminActual, setNombreAdminActual] = useState(
    nombreAdmin ?? sala.creador
  );
  const [ficherosSala, setFicherosSala] = useState<FicheroSala[]>(ficherosIniciales);
  const [mostrarModalSalida, setMostrarModalSalida] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [resumenSalida, setResumenSalida] = useState<ResumenSesion | null>(null);
  const [participantes, setParticipantes] = useState<{ userId: string; nombre: string }[]>([]);
  const [copiado, setCopiado] = useState(false);
  const [fasePomodoro, setFasePomodoro] = useState<FasePomodoro>(pomodoroInicial.fase);
  const abandonoEnviadoRef = useRef(false);
  const sesionIdRef = useRef<string | null>(null);
  const sesionCerradaRef = useRef(false);

  const microfonoPermitido =
    fasePomodoro === 'descanso_corto' || fasePomodoro === 'descanso_largo';

  const sincronizarAdminSala = useCallback(async () => {
    const supabase = createClient();
    const { data: filas } = await supabase
      .from('participantes')
      .select('perfil_id, rol')
      .eq('sala_id', sala.id);

    if (!filas) return;

    const soyAdmin = filas.some(
      (p) => p.perfil_id === userId && p.rol === 'admin'
    );
    if (soyAdmin) {
      setEsAdminActual(true);
      setNombreAdminActual(nombreUsuario);
      return;
    }

    const adminFila = filas.find((p) => p.rol === 'admin');
    if (adminFila) {
      const { data: perfilAdmin } = await supabase
        .from('perfiles')
        .select('nombre')
        .eq('id', adminFila.perfil_id)
        .maybeSingle();

      if (perfilAdmin?.nombre) {
        setNombreAdminActual(perfilAdmin.nombre);
      }
    }
  }, [sala.id, userId, nombreUsuario]);

  const abrirSesion = useCallback(async (): Promise<string | null> => {
    const res = (await iniciarSesionSala(sala.id)) as {
      error?: string | null;
      data?: { id: string } | null;
    } | null;
    if (res?.error) {
      console.error('Error en iniciarSesionSala:', res.error);
      return null;
    }
    return res?.data?.id ?? null;
  }, [sala.id]);

  const usarSesion = useCallback((id: string) => {
    sesionIdRef.current = id;
    sesionCerradaRef.current = false;
    setSesionId(id);
  }, []);

  const cerrarSesionAlSalirDeLaPagina = useCallback(() => {
    const id = sesionIdRef.current;
    if (!id || sesionCerradaRef.current || abandonoEnviadoRef.current) return;
    sesionCerradaRef.current = true;
    void fetch(`/api/sesiones/${id}/finalizar`, { method: 'POST', keepalive: true }).catch(
      () => {}
    );
  }, []);

  useEffect(() => {
    let cancelado = false;

    abrirSesion().then((id) => {
      if (!cancelado && id) usarSesion(id);
    });

    return () => {
      cancelado = true;
    };
  }, [abrirSesion, usarSesion]);

  useEffect(() => cerrarSesionAlSalirDeLaPagina, [cerrarSesionAlSalirDeLaPagina]);

  useEffect(() => {
    if (mostrarModalSalida) return;
    window.addEventListener('pagehide', cerrarSesionAlSalirDeLaPagina);
    return () => window.removeEventListener('pagehide', cerrarSesionAlSalirDeLaPagina);
  }, [mostrarModalSalida, cerrarSesionAlSalirDeLaPagina]);

  useEffect(() => {
    if (!sesionId || mostrarModalSalida) return;

    const supabase = createClient();
    const enviarLatido = async () => {
      const { data, error } = await supabase.rpc('latido_sesion', {
        p_sesion_id: sesionId,
      });
      if (error) {
        console.error('Error en latido_sesion:', error);
        return;
      }
      if (data === false) {
        const nueva = await abrirSesion();
        if (nueva) usarSesion(nueva);
        else router.push('/');
      }
    };

    const intervalo = setInterval(enviarLatido, 60_000);
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        void enviarLatido();
      }
    };

    document.addEventListener('visibilitychange', alCambiarVisibilidad);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [sesionId, mostrarModalSalida, abrirSesion, usarSesion, router]);

  // Escucha cambios de rol en participantes en tiempo real
  useEffect(() => {
    const supabase = createClient();
    let activo = true;
    let canal: ReturnType<typeof supabase.channel> | null = null;

    async function suscribirParticipantes() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!activo) return;
      if (sessionData.session?.access_token) {
        supabase.realtime.setAuth(sessionData.session.access_token);
      }

      canal = supabase
        .channel(`participantes-admin-${sala.id}-${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'participantes',
            filter: `sala_id=eq.${sala.id}`,
          },
          () => {
            if (activo) void sincronizarAdminSala();
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && activo) {
            void sincronizarAdminSala();
          }
        });
    }

    void suscribirParticipantes();

    return () => {
      activo = false;
      if (canal) {
        supabase.removeChannel(canal);
      }
    };
  }, [sala.id, sincronizarAdminSala]);

  useEffect(() => {
    const supabase = createClient();
    const canal = supabase.channel(`presencia:sala:${sala.id}`, {
      config: { presence: { key: userId } },
    });

    canal
      .on('presence', { event: 'sync' }, () => {
        const estado = canal.presenceState<{ nombre: string }>();
        const lista = Object.entries(estado).map(([key, presencias]) => ({
          userId: key,
          nombre: (presencias[0] as any).nombre ?? key,
        }));
        setParticipantes(lista);
        void sincronizarAdminSala();
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await canal.track({ nombre: nombreUsuario });
        }
      });

    return () => {
      supabase.removeChannel(canal);
    };
  }, [sala.id, userId, nombreUsuario, sincronizarAdminSala]);

  useEffect(() => {
    if (!mostrarModalSalida) return;

    const alCerrarPestana = () => {
      if (abandonoEnviadoRef.current) return;
      abandonoEnviadoRef.current = true;
      void fetch(`/api/salas/${sala.id}/abandonar`, {
        method: 'POST',
        keepalive: true,
      });
    };

    window.addEventListener('pagehide', alCerrarPestana);
    return () => window.removeEventListener('pagehide', alCerrarPestana);
  }, [mostrarModalSalida, sala.id]);

  const manejarSalida = async () => {
    if (saliendo) return;
    setSaliendo(true);
    setErrorGuardado(null);

    if (sesionId) {
      sesionCerradaRef.current = true;
      const res = await finalizarSesionSala(sesionId);
      if (res?.error) {
        console.error('Error en finalizarSesionSala:', res.error);
        setErrorGuardado(res.error);
      } else if (res?.data) {
        setResumenSalida(res.data);
      }
    } else {
      setErrorGuardado('No se encontró una sesión activa al entrar');
    }

    setSaliendo(false);
    setMostrarModalSalida(true);
  };

  const manejarConfirmarSalida = async (destino: string) => {
    if (abandonoEnviadoRef.current) {
      router.push(destino);
      return;
    }
    abandonoEnviadoRef.current = true;

    try {
      const res = await abandonarSala(sala.id);
      if (res?.error) {
        console.error('Error en abandonarSala:', res.error);
      }
    } finally {
      router.push(destino);
    }
  };

  const MAX_AVATARES = 3;
  const avataresVisibles = participantes.slice(0, MAX_AVATARES);
  const avataresRestantes = participantes.length - MAX_AVATARES;

  return (
    <div className="min-h-dvh lg:h-screen w-full flex flex-col lg:flex-row lg:overflow-hidden bg-background">
      {/* COLUMNA IZQUIERDA (Principal) */}
      <div className="lg:flex-1 flex flex-col p-3 sm:p-4 gap-3 sm:gap-4 lg:overflow-hidden min-w-0">
        {/* Cabecera de la sala */}
        <header className="flex items-center justify-between gap-2 bg-card px-3 sm:px-4 py-3 rounded-2xl border border-border shadow-sm shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={manejarSalida}
              disabled={saliendo}
              title="Salir de la sala"
              className="p-2 hover:bg-muted rounded-xl transition-colors border border-border shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-foreground" />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-foreground text-base md:text-lg leading-tight truncate">
                {sala.nombre}
              </h1>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1 flex-wrap">
                <span className="font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full tracking-wider text-[10px] uppercase">
                  {sala.asignatura}
                </span>
                {sala.asignaturaId !== null && (
                  <FavoritoAsignaturaButton
                    asignaturaId={sala.asignaturaId}
                    esFavorita={esFavorita}
                  />
                )}
                <span>
                  Sala {sala.tipo} · creada por @{sala.creador}
                </span>

                {esAdminActual && sala.tipo === 'privada' && sala.codigoAcceso && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-muted-foreground">Código:</span>
                    <span className="font-mono font-bold text-xs tracking-widest bg-muted px-2 py-0.5 rounded-lg border border-border text-foreground select-all">
                      {sala.codigoAcceso}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(sala.codigoAcceso!);
                          setCopiado(true);
                          setTimeout(() => setCopiado(false), 2000);
                        } catch {}
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      title="Copiar código"
                    >
                      {copiado ? '✓ Copiado' : 'Copiar'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex -space-x-2">
                {avataresVisibles.map((p, i) => (
                  <div
                    key={p.userId}
                    title={p.nombre}
                    className={`w-8 h-8 rounded-full border-2 border-background flex items-center justify-center ${COLORES_AVATAR[i % COLORES_AVATAR.length]}`}
                  >
                    <span className="text-[10px] font-bold">
                      {getInitiales(p.nombre)}
                    </span>
                  </div>
                ))}
                {avataresRestantes > 0 && (
                  <div className="w-8 h-8 rounded-full bg-foreground text-background text-[11px] font-bold flex items-center justify-center border-2 border-background">
                    +{avataresRestantes}
                  </div>
                )}
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {participantes.length}/{sala.limiteUsuarios}
              </span>
            </div>

            <div className="hidden sm:block w-px h-6 bg-border" />

            <VoiceControl
              salaId={sala.id}
              desactivar={mostrarModalSalida || saliendo}
              microfonoPermitido={microfonoPermitido}
            />
            <button
              onClick={manejarSalida}
              disabled={saliendo}
              title="Salir de la sala"
              className="px-3 sm:px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-colors flex items-center gap-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">
                {saliendo ? 'Saliendo...' : 'Salir'}
              </span>
            </button>
          </div>
        </header>

        {/* Pizarra Colaborativa */}
        <section className="h-[65vh] min-h-[360px] lg:h-auto lg:min-h-0 lg:flex-1 flex flex-col bg-card rounded-2xl border border-border shadow-sm p-3 sm:p-4">
          <div className="flex items-center gap-3 mb-3 shrink-0">
            <h2 className="text-sm font-bold text-foreground">
              Pizarra colaborativa
            </h2>
            <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full">
              En vivo
            </span>
          </div>

          <div className="relative isolate flex-1 rounded-xl overflow-hidden border border-border min-h-0">
            <Whiteboard
              salaId={sala.id}
              userId={userId}
              nombreUsuario={nombreUsuario}
            />
          </div>
        </section>

        {/* Archivos de la sesión */}
        <PanelFicheros
          salaId={sala.id}
          usuarioActualId={userId}
          esAdmin={esAdminActual}
          ficherosIniciales={ficherosIniciales}
          onFicherosChange={setFicherosSala}
        />
      </div>

      {/* COLUMNA DERECHA */}
      <aside className="w-full lg:w-80 xl:w-96 bg-[#0d1629] p-3 sm:p-4 flex flex-col gap-3 shrink-0 lg:h-full">
        <PomodoroTimer
          salaId={sala.id}
          pomodoroInicial={pomodoroInicial}
          esAdmin={esAdminActual}
          nombreAdmin={nombreAdminActual}
          onFaseChange={setFasePomodoro}
        />

        <ReproductorMusica />

        <ChatSala salaId={sala.id} userId={userId} nombreUsuario={nombreUsuario} />
      </aside>

      {/* Modal de resumen al salir */}
      {mostrarModalSalida && (
        <ModalSalidaSala
          nombreUsuario={nombreUsuario}
          nombreSala={sala.nombre}
          resumen={resumenSalida}
          errorGuardado={errorGuardado}
          ficheros={ficherosSala}
          onConfirmarSalida={manejarConfirmarSalida}
        />
      )}
    </div>
  );
}