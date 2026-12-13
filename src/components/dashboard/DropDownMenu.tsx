'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import ModalInvitarAmigo, {
  type SolicitudEnviadaInfo,
} from '@/components/dashboard/ModalInvitarAmigo';
import {
  Settings,
  LogOut,
  Users,
  Check,
  X,
  Zap,
  Sunrise,
  Moon,
  BookOpen,
  ChevronRight,
  Flame,
  Trophy,
  Crown,
  Clock,
  Timer,
  Star,
  Calendar,
} from 'lucide-react';

interface MenuProps {
  onClose: () => void;
}

const XP_POR_NIVEL = 500;

const IconosMap: Record<string, React.ElementType> = {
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

type Amigo = {
  id: string;
  nombre: string;
  avatar_url?: string;
  estado_amistad: 'pendiente' | 'aceptada';
  es_solicitante: boolean;
  estudiando_ahora: boolean;
  sala_id?: string;
  nombre_sala?: string;
};

type MiPerfilInfo = {
  nombre: string;
  avatar_url?: string;
  grado: string;
  nivel: number;
  xpTotal: number;
  xpActual: number;
  xpFaltante: number;
  porcentaje: number;
  iconosRecientes: React.ElementType[];
  totalLogros: number;
};

export default function MenuDesplegableUsuario({ onClose }: MenuProps) {
  const router = useRouter();

  const [amigos, setAmigos] = useState<Amigo[]>([]);
  const [miPerfil, setMiPerfil] = useState<MiPerfilInfo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [modalInvitarAbierto, setModalInvitarAbierto] = useState(false);

  useEffect(() => {
    let cancelado = false;

    async function cargarDatos() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelado) return;

      // 1. Perfil + logros
      const [{ data: perfilBd }, { data: misLogrosBd }, { data: amistades }] =
        await Promise.all([
          supabase
            .from('perfiles')
            .select('nombre, avatar_url, puntos_experiencia, curso, grados(nombre)')
            .eq('id', user.id)
            .maybeSingle(),
          supabase
            .from('usuario_logros')
            .select('logro_id, obtenido_en, logros(icono)')
            .eq('user_id', user.id)
            .order('obtenido_en', { ascending: false }),
          supabase
            .from('amistades')
            .select('solicitante_id, receptor_id, estado')
            .or(`solicitante_id.eq.${user.id},receptor_id.eq.${user.id}`),
        ]);

      if (cancelado) return;

      const xpTotal = perfilBd?.puntos_experiencia ?? 0;
      const xpActual = xpTotal % XP_POR_NIVEL;
      const iconosExtraidos: React.ElementType[] = (misLogrosBd ?? [])
        .slice(0, 3)
        .map((ul) => {
          const icono = (ul.logros as { icono?: string | null } | null)?.icono;
          return IconosMap[icono ?? ''] || Star;
        });

      const nombreGrado =
        (perfilBd?.grados as { nombre?: string } | null)?.nombre || 'Sin grado';

      setMiPerfil({
        nombre: perfilBd?.nombre || user.email?.split('@')[0] || 'Usuario',
        avatar_url: perfilBd?.avatar_url ?? undefined,
        grado: perfilBd?.curso ? `${nombreGrado} · ${perfilBd.curso}º` : nombreGrado,
        nivel: Math.floor(xpTotal / XP_POR_NIVEL) + 1,
        xpTotal,
        xpActual,
        xpFaltante: XP_POR_NIVEL - xpActual,
        porcentaje: (xpActual / XP_POR_NIVEL) * 100,
        iconosRecientes: iconosExtraidos,
        totalLogros: misLogrosBd?.length ?? 0,
      });

      // 2. Amigos y actividad real
      if (amistades && amistades.length > 0) {
        const idsAmigos = amistades.map((a) =>
          a.solicitante_id === user.id ? a.receptor_id : a.solicitante_id
        );

        const [{ data: perfilesAmigos }, { data: actividad }] = await Promise.all([
          supabase
            .from('perfiles')
            .select('id, nombre, avatar_url')
            .in('id', idsAmigos),
          supabase
            .from('participantes')
            .select('perfil_id, sala_id, salas(nombre)')
            .in('perfil_id', idsAmigos),
        ]);

        if (cancelado) return;

        const activos = new Map<string, { salaId: string; nombreSala: string }>(
          (actividad ?? []).map((a) => [
            a.perfil_id,
            {
              salaId: a.sala_id,
              nombreSala:
                (a.salas as { nombre?: string } | null)?.nombre || 'Sala activa',
            },
          ])
        );

        if (perfilesAmigos) {
          const listaAmigos: Amigo[] = perfilesAmigos.map((p) => {
            const relacion = amistades.find(
              (a) => a.solicitante_id === p.id || a.receptor_id === p.id
            );
            const salaActiva = activos.get(p.id);

            return {
              id: p.id,
              nombre: p.nombre || 'Usuario',
              avatar_url: p.avatar_url ?? undefined,
              estado_amistad:
                (relacion?.estado as 'pendiente' | 'aceptada') || 'pendiente',
              es_solicitante: relacion?.solicitante_id === user.id,
              estudiando_ahora: Boolean(salaActiva),
              sala_id: salaActiva?.salaId,
              nombre_sala: salaActiva?.nombreSala,
            };
          });

          setAmigos(listaAmigos);
        }
      }

      setCargando(false);
    }

    cargarDatos();
    return () => {
      cancelado = true;
    };
  }, []);

  const handleCerrarSesion = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    onClose();
    router.refresh();
    router.push('/');
  };

  const aceptarPeticion = async (idAmigo: string) => {
    setAmigos((prev) =>
      prev.map((a) =>
        a.id === idAmigo ? { ...a, estado_amistad: 'aceptada' } : a
      )
    );

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { error } = await supabase
        .from('amistades')
        .update({ estado: 'aceptada' })
        .match({ solicitante_id: idAmigo, receptor_id: user.id });

      if (error) {
        console.error('Error al guardar la amistad:', error);
        setAmigos((prev) =>
          prev.map((a) =>
            a.id === idAmigo ? { ...a, estado_amistad: 'pendiente' } : a
          )
        );
      }
    }
  };

  const rechazarPeticion = async (idAmigo: string) => {
    const amigosPrevios = [...amigos];
    setAmigos((prev) => prev.filter((a) => a.id !== idAmigo));

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { error } = await supabase
        .from('amistades')
        .delete()
        .match({ solicitante_id: idAmigo, receptor_id: user.id });

      if (error) {
        console.error('Error al rechazar la petición:', error);
        setAmigos(amigosPrevios);
      }
    }
  };

  const registrarSolicitudEnviada = (receptor: SolicitudEnviadaInfo) => {
    setAmigos((prev) => {
      const existe = prev.some((a) => a.id === receptor.id);
      if (existe) {
        return prev.map((a) =>
          a.id === receptor.id
            ? { ...a, estado_amistad: 'pendiente', es_solicitante: true }
            : a
        );
      }
      return [
        ...prev,
        {
          id: receptor.id,
          nombre: receptor.nombre,
          avatar_url: receptor.avatar_url,
          estado_amistad: 'pendiente',
          es_solicitante: true,
          estudiando_ahora: false,
        },
      ];
    });
  };

  const amigosAceptados = amigos.filter((a) => a.estado_amistad === 'aceptada');
  const peticionesRecibidas = amigos.filter(
    (a) => a.estado_amistad === 'pendiente' && !a.es_solicitante
  );

  const coloresIconos = [
    'bg-accent text-white',
    'bg-sky-200 text-sky-800',
    'bg-rose-300 text-rose-900',
  ];

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />

      <div className="absolute right-2 sm:right-0 top-14 w-80 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-4rem)] overflow-y-auto bg-background rounded-2xl shadow-xl border border-border z-50 overflow-hidden flex flex-col">
        {/* SECCIÓN 1: PERFIL DINÁMICO */}
        {miPerfil && (
          <div className="bg-[#0A192F] p-5 text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full bg-accent/20 border-2 border-accent flex items-center justify-center overflow-hidden shrink-0">
                  {miPerfil.avatar_url ? (
                    <img
                      src={miPerfil.avatar_url}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-bold text-lg">
                      {miPerfil.nombre.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-base leading-tight truncate">
                    @{miPerfil.nombre}
                  </h3>
                  <p className="text-xs text-white/60 truncate">
                    {miPerfil.grado}
                  </p>
                </div>
              </div>
              <div className="bg-accent/80 text-accent-foreground text-xs font-bold px-3 py-1 rounded-full shrink-0">
                Nivel {miPerfil.nivel}
              </div>
            </div>

            <div className="mb-4">
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span>
                  {miPerfil.xpActual} / {XP_POR_NIVEL} XP
                </span>
                <span className="text-white/60">
                  {miPerfil.xpFaltante} XP para nivel {miPerfil.nivel + 1}
                </span>
              </div>
              <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-1000"
                  style={{ width: `${miPerfil.porcentaje}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 mb-4">
              {miPerfil.iconosRecientes.length > 0 ? (
                miPerfil.iconosRecientes.map((IconoComponent, index) => (
                  <div
                    key={index}
                    className={`p-1.5 rounded-lg ${coloresIconos[index % coloresIconos.length]}`}
                  >
                    <IconoComponent className="w-4 h-4" />
                  </div>
                ))
              ) : (
                <div className="p-1.5 bg-white/10 text-white/50 rounded-lg">
                  <Star className="w-4 h-4" />
                </div>
              )}
              <span className="text-xs text-white/60 ml-2">
                {miPerfil.totalLogros === 0
                  ? 'Sin logros aún'
                  : miPerfil.totalLogros === 1
                    ? '1 logro'
                    : `${miPerfil.totalLogros} logros`}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <Link
                href="/profile"
                onClick={onClose}
                className="text-xs font-medium text-purple-500 hover:text-white flex items-center transition-colors"
              >
                Ver perfil <ChevronRight className="w-4 h-4 ml-1" />
              </Link>
            </div>
          </div>
        )}

        {/* SECCIÓN 2: AMIGOS Y ACTIVIDAD */}
        <div className="p-4 flex-1 overflow-y-auto border-b border-border border-dashed">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-foreground font-semibold">
              <Users className="w-4 h-4" />
              <span>Amigos</span>
            </div>
          </div>

          <div className="space-y-4">
            {cargando && (
              <p className="text-xs text-muted-foreground text-center py-4">
                Cargando...
              </p>
            )}

            {amigosAceptados.length === 0 &&
              !cargando &&
              peticionesRecibidas.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  No tienes amigos añadidos.
                </p>
              )}

            {amigosAceptados.map((amigo) => (
              <div key={amigo.id} className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center font-bold uppercase text-foreground overflow-hidden">
                    {amigo.avatar_url ? (
                      <img
                        src={amigo.avatar_url}
                        alt={amigo.nombre}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      amigo.nombre.charAt(0)
                    )}
                  </div>
                  {amigo.estudiando_ahora && (
                    <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-background rounded-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground leading-tight truncate">
                    {amigo.nombre}
                  </p>
                  <p
                    className={`text-xs truncate ${
                      amigo.estudiando_ahora
                        ? 'text-rose-500/80'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {amigo.estudiando_ahora
                      ? `Estudiando en ${amigo.nombre_sala}`
                      : 'Desconectado'}
                  </p>
                </div>
              </div>
            ))}

            {peticionesRecibidas.map((pet) => (
              <div
                key={pet.id}
                className="flex items-center gap-3 bg-accent/10 p-2.5 rounded-xl border border-accent/20"
              >
                <div className="w-10 h-10 rounded-full bg-amber-400 flex items-center justify-center font-bold text-black uppercase shrink-0">
                  {pet.nombre.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground leading-tight truncate">
                    {pet.nombre}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    Quiere ser tu amigo/a
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    onClick={() => aceptarPeticion(pet.id)}
                    className="p-1.5 bg-emerald-500 text-white rounded-md hover:bg-emerald-600 transition-colors cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => rechazarPeticion(pet.id)}
                    className="p-1.5 bg-muted text-muted-foreground rounded-md hover:bg-destructive hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setModalInvitarAbierto(true)}
            className="w-full mt-5 py-2 bg-accent/10 text-accent font-semibold rounded-lg text-sm hover:bg-accent/20 transition-colors cursor-pointer"
          >
            Invitar a amigos
          </button>
        </div>

        {/* SECCIÓN 3: FOOTER */}
        <div className="p-2 flex items-center gap-2 bg-muted/20">
          <Link
            href="/settings"
            onClick={onClose}
            className="flex-1 flex items-center justify-center gap-2 p-2 rounded-md hover:bg-muted text-sm font-medium text-foreground transition-colors"
          >
            <Settings className="w-4 h-4" /> Ajustes
          </Link>
          <button
            onClick={handleCerrarSesion}
            className="flex-1 flex items-center justify-center gap-2 p-2 rounded-md hover:bg-destructive/10 text-sm font-medium text-destructive transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Cerrar sesión
          </button>
        </div>
      </div>

      <ModalInvitarAmigo
        abierto={modalInvitarAbierto}
        onCerrar={() => setModalInvitarAbierto(false)}
        onSolicitudEnviada={registrarSolicitudEnviada}
      />
    </>
  );
}