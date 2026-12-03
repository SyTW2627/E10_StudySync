'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCheck,
  Clock,
  Crown,
  Flame,
  Loader2,
  Moon,
  Star,
  Sunrise,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type {
  Notificacion,
  NotificacionPayload,
  NotificacionTipo,
} from '@/types/domain';

type FiltroTab = 'todas' | 'sin_leer' | 'salas' | 'amigos';

type NotifPrefs = {
  friendRequests: boolean;
  roomInvites: boolean;
  dailyReminder: boolean;
  weeklyEmail: boolean;
};

const STORAGE_KEY = 'studysync_notif_prefs';

const IconosLogroMap: Record<string, React.ElementType> = {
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

function leerPreferencias(): NotifPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        friendRequests: true,
        roomInvites: true,
        dailyReminder: true,
        weeklyEmail: false,
      };
    }
    return {
      friendRequests: true,
      roomInvites: true,
      dailyReminder: true,
      weeklyEmail: false,
      ...JSON.parse(raw),
    };
  } catch {
    return {
      friendRequests: true,
      roomInvites: true,
      dailyReminder: true,
      weeklyEmail: false,
    };
  }
}

function formatearTiempoRelativo(fechaIso: string): string {
  const diffSeg = Math.max(
    0,
    Math.floor((Date.now() - new Date(fechaIso).getTime()) / 1000)
  );
  if (diffSeg < 60) return 'Ahora mismo';
  const mins = Math.floor(diffSeg / 60);
  if (mins < 60) return `Hace ${mins} min`;
  const horas = Math.floor(mins / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `Hace ${dias} d`;
}

interface NotificacionesDropdownProps {
  abierto: boolean;
  onToggle: () => void;
  onCerrar: () => void;
}

export default function NotificacionesDropdown({
  abierto,
  onToggle,
  onCerrar,
}: NotificacionesDropdownProps) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [avatares, setAvatares] = useState<Record<string, string | null>>({});
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<FiltroTab>('todas');
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [errorCard, setErrorCard] = useState<Record<string, string>>({});
  const [prefs, setPrefs] = useState<NotifPrefs>({
    friendRequests: true,
    roomInvites: true,
    dailyReminder: true,
    weeklyEmail: false,
  });

  useEffect(() => {
    setPrefs(leerPreferencias());
  }, [abierto]);

  const cargarAvatares = useCallback(async (lista: Notificacion[]) => {
    const ids = new Set<string>();
    for (const n of lista) {
      const p = (n.payload ?? {}) as Record<string, unknown>;
      if (typeof p.solicitante_id === 'string') ids.add(p.solicitante_id);
      if (typeof p.amigo_id === 'string') ids.add(p.amigo_id);
    }
    if (ids.size === 0) return;

    const supabase = createClient();
    const { data } = await supabase
      .from('perfiles')
      .select('id, avatar_url')
      .in('id', Array.from(ids));

    if (data) {
      setAvatares((prev) => {
        const next = { ...prev };
        for (const perfil of data) {
          next[perfil.id] = perfil.avatar_url;
        }
        return next;
      });
    }
  }, []);

  // Carga inicial + suscripción Realtime a altas, actualizaciones y bajas
  useEffect(() => {
    const supabase = createClient();
    let activo = true;
    let canal: ReturnType<typeof supabase.channel> | null = null;

    async function inicializar() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !activo) {
        setCargando(false);
        return;
      }

      setUserId(user.id);

      const { data } = await supabase
        .from('notificaciones')
        .select('id, user_id, tipo, payload, leida, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30);

      if (!activo) return;
      const lista = (data ?? []) as Notificacion[];
      setNotificaciones(lista);
      setCargando(false);
      void cargarAvatares(lista);

      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.access_token) {
        supabase.realtime.setAuth(sessionData.session.access_token);
      }

      canal = supabase
        .channel(`notificaciones-${user.id}-${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notificaciones',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            if (!activo) return;
            const nueva = payload.new as Notificacion;
            setNotificaciones((prev) =>
              prev.some((n) => n.id === nueva.id) ? prev : [nueva, ...prev]
            );
            void cargarAvatares([nueva]);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'notificaciones',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            if (!activo) return;
            const actualizada = payload.new as Notificacion;
            setNotificaciones((prev) =>
              prev.map((n) => (n.id === actualizada.id ? actualizada : n))
            );
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'notificaciones',
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            if (!activo) return;
            const eliminada = payload.old as { id?: string };
            if (eliminada.id) {
              setNotificaciones((prev) =>
                prev.filter((n) => n.id !== eliminada.id)
              );
            }
          }
        )
        .subscribe();
    }

    void inicializar();

    return () => {
      activo = false;
      if (canal) {
        supabase.removeChannel(canal);
      }
    };
  }, [cargarAvatares]);

  const notificacionesVisibles = useMemo(() => {
    return notificaciones.filter((n) => {
      if (
        !prefs.friendRequests &&
        (n.tipo === 'solicitud_amistad' || n.tipo === 'amistad_aceptada')
      ) {
        return false;
      }
      if (
        !prefs.roomInvites &&
        (n.tipo === 'amigo_estudiando' || n.tipo === 'invitacion_sala')
      ) {
        return false;
      }
      return true;
    });
  }, [notificaciones, prefs]);

  const totalSinLeer = useMemo(
    () => notificacionesVisibles.filter((n) => !n.leida).length,
    [notificacionesVisibles]
  );

  const listaFiltrada = useMemo(() => {
    switch (filtro) {
      case 'sin_leer':
        return notificacionesVisibles.filter((n) => !n.leida);
      case 'salas':
        return notificacionesVisibles.filter(
          (n) => n.tipo === 'amigo_estudiando' || n.tipo === 'invitacion_sala'
        );
      case 'amigos':
        return notificacionesVisibles.filter(
          (n) => n.tipo === 'solicitud_amistad' || n.tipo === 'amistad_aceptada'
        );
      default:
        return notificacionesVisibles;
    }
  }, [filtro, notificacionesVisibles]);

  const marcarComoLeida = async (notifId: string) => {
    setNotificaciones((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, leida: true } : n))
    );
    const supabase = createClient();
    await supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('id', notifId);
  };

  const eliminarNotificacion = async (notifId: string) => {
    setNotificaciones((prev) => prev.filter((n) => n.id !== notifId));
    const supabase = createClient();
    await supabase.from('notificaciones').delete().eq('id', notifId);
  };

  const marcarTodoComoLeido = async () => {
    if (!userId || totalSinLeer === 0) return;
    setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));

    const supabase = createClient();
    await supabase
      .from('notificaciones')
      .update({ leida: true })
      .eq('user_id', userId)
      .eq('leida', false);
  };

  const manejarAceptarAmistad = async (
    notif: Notificacion,
    solicitanteId: string
  ) => {
    if (!userId || procesandoId) return;
    setProcesandoId(notif.id);
    setErrorCard((prev) => {
      const copy = { ...prev };
      delete copy[notif.id];
      return copy;
    });

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('amistades')
        .update({ estado: 'aceptada' })
        .match({ solicitante_id: solicitanteId, receptor_id: userId });

      if (error) {
        setErrorCard((prev) => ({
          ...prev,
          [notif.id]: 'No se pudo aceptar la solicitud.',
        }));
        return;
      }

      await eliminarNotificacion(notif.id);
      router.refresh();
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarRechazarAmistad = async (
    notif: Notificacion,
    solicitanteId: string
  ) => {
    if (!userId || procesandoId) return;
    setProcesandoId(notif.id);
    setErrorCard((prev) => {
      const copy = { ...prev };
      delete copy[notif.id];
      return copy;
    });

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('amistades')
        .delete()
        .match({ solicitante_id: solicitanteId, receptor_id: userId });

      if (error) {
        setErrorCard((prev) => ({
          ...prev,
          [notif.id]: 'No se pudo rechazar la solicitud.',
        }));
        return;
      }

      await eliminarNotificacion(notif.id);
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarUnirseSala = async (notif: Notificacion, salaId: string) => {
    if (procesandoId) return;
    setProcesandoId(notif.id);
    setErrorCard((prev) => {
      const copy = { ...prev };
      delete copy[notif.id];
      return copy;
    });

    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('unirse_sala', {
        p_sala_id: salaId,
      });

      if (error) {
        setErrorCard((prev) => ({
          ...prev,
          [notif.id]: error.message || 'No se pudo entrar en la sala.',
        }));
        return;
      }

      await marcarComoLeida(notif.id);
      onCerrar();
      router.push(`/sala/${salaId}`);
    } finally {
      setProcesandoId(null);
    }
  };

  const tabs: { id: FiltroTab; label: string }[] = [
    { id: 'todas', label: 'Todas' },
    {
      id: 'sin_leer',
      label: totalSinLeer > 0 ? `Sin leer · ${totalSinLeer}` : 'Sin leer',
    },
    { id: 'salas', label: 'Salas' },
    { id: 'amigos', label: 'Amigos' },
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-label="Notificaciones"
        aria-expanded={abierto}
        className="relative p-2 rounded-full hover:bg-muted/60 transition-colors cursor-pointer text-foreground"
      >
        <Bell className="w-5 h-5" />
        {totalSinLeer > 0 && (
          <span className="absolute top-0 right-0 min-w-4 h-4 px-1 bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-background">
            {totalSinLeer > 9 ? '9+' : totalSinLeer}
          </span>
        )}
      </button>

      {abierto && (
        <>
          <div className="fixed inset-0 z-40" onClick={onCerrar} />

          <div
            role="dialog"
            aria-label="Panel de notificaciones"
            className="absolute right-0 top-12 w-[380px] max-w-[calc(100vw-2rem)] bg-background rounded-2xl shadow-2xl border border-border z-50 overflow-hidden flex flex-col max-h-[520px]"
          >
            {/* Cabecera */}
            <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#0A192F] dark:text-foreground">
                Notificaciones
              </h2>
              <button
                type="button"
                onClick={marcarTodoComoLeido}
                disabled={totalSinLeer === 0}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7c4d6b] hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-default"
              >
                <CheckCheck className="w-4 h-4" />
                Marcar todo como leído
              </button>
            </div>

            {/* Filtros */}
            <div className="px-5 pb-3 flex items-center gap-2 overflow-x-auto">
              {tabs.map((tab) => {
                const activa = filtro === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltro(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      activa
                        ? 'bg-[#0A192F] text-white dark:bg-primary dark:text-primary-foreground'
                        : 'bg-background border border-border text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Lista de notificaciones */}
            <div className="px-4 pb-4 space-y-2.5 overflow-y-auto flex-1">
              {cargando && (
                <p className="text-xs text-muted-foreground text-center py-8">
                  Cargando notificaciones...
                </p>
              )}

              {!cargando && listaFiltrada.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-8">
                  No tienes notificaciones en esta sección.
                </p>
              )}

              {!cargando &&
                listaFiltrada.map((notif) => {
                  const tipo = notif.tipo as NotificacionTipo;
                  const payload = (notif.payload ?? {}) as Record<
                    string,
                    unknown
                  >;
                  const cargandoEsta = procesandoId === notif.id;
                  const errorDeEsta = errorCard[notif.id];

                  const tarjetaClass = `relative rounded-2xl p-3.5 transition-colors ${
                    !notif.leida
                      ? 'bg-[#f1effa] dark:bg-accent/15'
                      : 'bg-card border border-border'
                  }`;

                  // 1. SOLICITUD DE AMISTAD
                  if (tipo === 'solicitud_amistad') {
                    const data =
                      payload as unknown as NotificacionPayload['solicitud_amistad'];
                    const avatarUrl = avatares[data.solicitante_id];

                    return (
                      <div key={notif.id} className={tarjetaClass}>
                        {!notif.leida && (
                          <span
                            aria-label="Sin leer"
                            className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[#7c4d6b]"
                          />
                        )}
                        <div className="flex items-start gap-3 pr-3">
                          <div className="w-11 h-11 rounded-full bg-amber-400 text-slate-900 font-bold flex items-center justify-center shrink-0 overflow-hidden uppercase">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={data.nombre}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (data.nombre || 'U').charAt(0)
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground leading-snug">
                              <span className="font-bold">{data.nombre}</span> te
                              ha enviado una solicitud de amistad
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatearTiempoRelativo(notif.created_at)}
                            </p>

                            <div className="flex items-center gap-2 mt-2.5">
                              <button
                                type="button"
                                disabled={cargandoEsta}
                                onClick={() =>
                                  void manejarAceptarAmistad(
                                    notif,
                                    data.solicitante_id
                                  )
                                }
                                className="px-4 py-1.5 rounded-xl bg-[#7c4d6b] hover:bg-[#693f5a] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {cargandoEsta ? 'Procesando...' : 'Aceptar'}
                              </button>
                              <button
                                type="button"
                                disabled={cargandoEsta}
                                onClick={() =>
                                  void manejarRechazarAmistad(
                                    notif,
                                    data.solicitante_id
                                  )
                                }
                                className="px-4 py-1.5 rounded-xl bg-white dark:bg-muted text-foreground border border-border/60 hover:bg-muted text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                              >
                                Rechazar
                              </button>
                            </div>

                            {errorDeEsta && (
                              <p className="text-[11px] text-destructive mt-1.5">
                                {errorDeEsta}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // 2. AMISTAD ACEPTADA
                  if (tipo === 'amistad_aceptada') {
                    const data =
                      payload as unknown as NotificacionPayload['amistad_aceptada'];
                    const avatarUrl = avatares[data.amigo_id];

                    return (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (!notif.leida) void marcarComoLeida(notif.id);
                        }}
                        className={`${tarjetaClass} cursor-pointer`}
                      >
                        {!notif.leida && (
                          <span
                            aria-label="Sin leer"
                            className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[#7c4d6b]"
                          />
                        )}
                        <div className="flex items-start gap-3 pr-3">
                          <div className="w-11 h-11 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center shrink-0 overflow-hidden uppercase">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={data.nombre}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (data.nombre || 'U').charAt(0)
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground leading-snug">
                              <span className="font-bold">{data.nombre}</span> ha
                              aceptado tu solicitud de amistad
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatearTiempoRelativo(notif.created_at)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // 3. AMIGO ESTUDIANDO / INVITACIÓN A SALA
                  if (
                    tipo === 'amigo_estudiando' ||
                    tipo === 'invitacion_sala'
                  ) {
                    const esAmigoEstudiando = tipo === 'amigo_estudiando';
                    const nombrePersona = esAmigoEstudiando
                      ? (payload.nombre as string)
                      : (payload.invitado_por as string);
                    const nombreSala = payload.nombre_sala as string;
                    const salaId = payload.sala_id as string;
                    const amigoId = payload.amigo_id as string | undefined;
                    const avatarUrl = amigoId ? avatares[amigoId] : undefined;
                    const sesionActiva =
                      !esAmigoEstudiando || payload.activa !== false;

                    return (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (!notif.leida) void marcarComoLeida(notif.id);
                        }}
                        className={`${tarjetaClass} ${!sesionActiva ? 'cursor-pointer' : ''}`}
                      >
                        {!notif.leida && (
                          <span
                            aria-label="Sin leer"
                            className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[#7c4d6b]"
                          />
                        )}
                        <div className="flex items-start gap-3 pr-3">
                          <div className="w-11 h-11 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300 font-bold flex items-center justify-center shrink-0 overflow-hidden uppercase">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={nombrePersona}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (nombrePersona || 'A').charAt(0)
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground leading-snug">
                              <span className="font-bold">{nombrePersona}</span>{' '}
                              {esAmigoEstudiando
                                ? sesionActiva
                                  ? 'está estudiando en '
                                  : 'estuvo estudiando en '
                                : 'te invita a la sala '}
                              <span className="font-semibold">{nombreSala}</span>
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatearTiempoRelativo(notif.created_at)}
                            </p>

                            {sesionActiva ? (
                              <div
                                className="mt-2.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  disabled={cargandoEsta}
                                  onClick={() =>
                                    void manejarUnirseSala(notif, salaId)
                                  }
                                  className="px-4 py-1.5 rounded-xl bg-[#0A192F] hover:opacity-90 text-white dark:bg-primary dark:text-primary-foreground text-xs font-semibold transition-opacity inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  {cargandoEsta && (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  )}
                                  Unirme
                                </button>
                              </div>
                            ) : (
                              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] font-medium">
                                Sesión finalizada
                              </span>
                            )}

                            {errorDeEsta && (
                              <p className="text-[11px] text-destructive mt-1.5">
                                {errorDeEsta}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  // 4. LOGRO DESBLOQUEADO
                  if (tipo === 'logro_desbloqueado') {
                    const data =
                      payload as unknown as NotificacionPayload['logro_desbloqueado'];
                    const IconoLogro =
                      IconosLogroMap[data.icono ?? ''] || Trophy;

                    return (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (!notif.leida) void marcarComoLeida(notif.id);
                          onCerrar();
                          router.push('/logros');
                        }}
                        className={`${tarjetaClass} cursor-pointer`}
                      >
                        {!notif.leida && (
                          <span
                            aria-label="Sin leer"
                            className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[#7c4d6b]"
                          />
                        )}
                        <div className="flex items-center gap-3 pr-3">
                          <div className="w-11 h-11 rounded-full bg-[#7c4d6b] text-white flex items-center justify-center shrink-0">
                            <IconoLogro className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground leading-snug">
                              Has desbloqueado el logro{' '}
                              <span className="font-bold">
                                {data.nombre_logro}
                              </span>
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatearTiempoRelativo(notif.created_at)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}