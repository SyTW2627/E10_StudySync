'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { 
  Settings, LogOut, Users, Check, X, 
  Zap, Moon, BookOpen, ChevronRight,
  Flame, Trophy, Crown, Clock, Timer, Star, Calendar // Importamos todos los posibles iconos
} from 'lucide-react';

interface MenuProps {
  onClose: () => void;
}

// Mapas y tipos
const IconosMap: Record<string, React.ElementType> = {
  'zap': Zap, 'sunrise': Zap, // Fallback si no está importado Sunrise
  'moon': Moon, 'flame': Flame,
  'trophy': Trophy, 'crown': Crown, 'users': Users, 'clock': Clock,
  'book': BookOpen, 'timer': Timer, 'star': Star, 'calendar': Calendar
};

type Amigo = {
  id: string;
  nombre: string;
  estado_amistad: 'pendiente' | 'aceptada';
  es_solicitante: boolean;
  estudiando_ahora: boolean;
  nombre_sala?: string;
};

type MiPerfilInfo = {
  nombre: string;
  avatar_url?: string;
  carrera: string;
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
  
  // Estados
  const [amigos, setAmigos] = useState<Amigo[]>([]);
  const [miPerfil, setMiPerfil] = useState<MiPerfilInfo | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    async function cargarDatos() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // ==========================================
      // 1. CARGAR DATOS DEL USUARIO (Perfil + Logros)
      // ==========================================
      const { data: perfilBd } = await supabase
        .from('perfiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      const { data: misLogrosBd } = await supabase
        .from('usuario_logros')
        .select('logro_id, obtenido_en')
        .eq('user_id', user.id)
        .order('obtenido_en', { ascending: false }); // Los más recientes primero

      const { data: catalogoLogros } = await supabase
        .from('logros')
        .select('*');

      // Calcular XP y extraer iconos
      let xpCalculada = 0;
      const iconosExtraidos: React.ElementType[] = [];

      if (misLogrosBd && catalogoLogros) {
        misLogrosBd.forEach(ul => {
          const logro = catalogoLogros.find(l => l.id === ul.logro_id);
          if (logro) {
            const multiplicador = logro.tipo_metrica === 'horas' ? 10 : 30;
            xpCalculada += 50 + (logro.cantidad_requerida * multiplicador);
            
            // Guardamos los 3 primeros iconos (los más recientes)
            if (iconosExtraidos.length < 3 && logro.icono) {
              const ComponenteIcono = IconosMap[logro.icono] || Star;
              iconosExtraidos.push(ComponenteIcono);
            }
          }
        });
      }

      setMiPerfil({
        nombre: perfilBd?.nombre || user.email?.split('@')[0] || 'Usuario',
        avatar_url: perfilBd?.avatar_url ?? undefined,
        carrera: 'Ingeniería', // Si tienes columna de carrera en perfiles, cámbiala por perfilBd.carrera
        nivel: Math.floor(xpCalculada / 500) + 1,
        xpTotal: xpCalculada,
        xpActual: xpCalculada % 500,
        xpFaltante: 500 - (xpCalculada % 500),
        porcentaje: ((xpCalculada % 500) / 500) * 100,
        iconosRecientes: iconosExtraidos,
        totalLogros: misLogrosBd?.length || 0
      });

      // ==========================================
      // 2. CARGAR AMIGOS Y ESTADOS
      // ==========================================
      const { data: amistades } = await supabase
        .from('amistades')
        .select('solicitante_id, receptor_id, estado')
        .or(`solicitante_id.eq.${user.id},receptor_id.eq.${user.id}`);

      if (amistades && amistades.length > 0) {
        const idsAmigos = amistades.map(a => 
          a.solicitante_id === user.id ? a.receptor_id : a.solicitante_id
        );

        const { data: perfilesAmigos } = await supabase
          .from('perfiles')
          .select('id, nombre')
          .in('id', idsAmigos);

        const { data: actividad } = await supabase
          .from('participantes')
          .select('usuario_id, salas(nombre)')
          .in('usuario_id', idsAmigos)
          .is('salida_en', null);

        const activos = new Map(actividad?.map((a: any) => [a.usuario_id, a.salas?.nombre]) || []);

        if (perfilesAmigos) {
          const listaAmigos = perfilesAmigos.map(p => {
            const relacion = amistades.find(a => a.solicitante_id === p.id || a.receptor_id === p.id);
            return {
              id: p.id,
              nombre: p.nombre || 'Usuario',
              estado_amistad: relacion?.estado || 'pendiente',
              es_solicitante: relacion?.solicitante_id === user.id,
              estudiando_ahora: activos.has(p.id),
              nombre_sala: activos.get(p.id) || 'Aula activa'
            };
          }) as Amigo[];
          
          setAmigos(listaAmigos);
        }
      }
      setCargando(false);
    }
    
    cargarDatos();
  }, []);

  const handleCerrarSesion = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
    router.push('/');
  };

  const aceptarPeticion = async (idAmigo: string) => {
    // 1. Actualización visual instantánea (Optimistic UI) para que el usuario no espere
    setAmigos(prev => prev.map(a => a.id === idAmigo ? { ...a, estado_amistad: 'aceptada' } : a));

    // 2. Actualización real en la base de datos
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      const { error } = await supabase
        .from('amistades')
        .update({ estado: 'aceptada' })
        // Buscamos la fila exacta: el amigo fue el solicitante y yo soy el receptor
        .match({ solicitante_id: idAmigo, receptor_id: user.id });

      if (error) {
        console.error("Error al guardar la amistad:", error);
        // Si falla la red, revertimos el cambio visual para que vuelva a salir en pendientes
        setAmigos(prev => prev.map(a => a.id === idAmigo ? { ...a, estado_amistad: 'pendiente' } : a));
      }
    }
  };

  const rechazarPeticion = async (idAmigo: string) => {
    // 1. Guardamos la lista actual por si algo falla (Backup)
    const amigosPrevios = [...amigos];
    
    // 2. Lo quitamos de la vista inmediatamente (Optimistic UI)
    setAmigos(prev => prev.filter(a => a.id !== idAmigo));

    // 3. Lo borramos de la base de datos
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      const { error } = await supabase
        .from('amistades')
        .delete() // Borramos la fila por completo
        .match({ solicitante_id: idAmigo, receptor_id: user.id });

      if (error) {
        console.error("Error al rechazar la petición:", error);
        // Si hay error de red, le devolvemos la petición a la pantalla
        setAmigos(amigosPrevios);
      }
    }
  };

  const amigosAceptados = amigos.filter(a => a.estado_amistad === 'aceptada');
  const peticionesRecibidas = amigos.filter(a => a.estado_amistad === 'pendiente' && !a.es_solicitante);

  // Colores para los iconos de logros dinámicos
  const coloresIconos = [
    'bg-accent text-white', 
    'bg-sky-200 text-sky-800', 
    'bg-rose-300 text-rose-900'
  ];

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />

      <div className="absolute right-0 top-14 w-80 bg-background rounded-2xl shadow-xl border border-border z-50 overflow-hidden flex flex-col">
        
        {/* SECCIÓN 1: PERFIL DINÁMICO */}
        {miPerfil && (
          <div className="bg-[#0A192F] p-5 text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-accent/20 border-2 border-accent p-0 flex items-center justify-center overflow-hidden">
                  {miPerfil.avatar_url ? (
                    <img src={miPerfil.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-bold text-lg">{miPerfil.nombre.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight truncate max-w-[120px]">@{miPerfil.nombre}</h3>
                  <p className="text-xs text-white/60">{miPerfil.carrera}</p>
                </div>
              </div>
              <div className="bg-accent/80 text-accent-foreground text-xs font-bold px-3 py-1 rounded-full">
                Nivel {miPerfil.nivel}
              </div>
            </div>

            <div className="mb-4">
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span>{miPerfil.xpActual} / 500 XP</span>
                <span className="text-white/60">{miPerfil.xpFaltante} XP para nivel {miPerfil.nivel + 1}</span>
              </div>
              <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-accent rounded-full transition-all duration-1000" 
                  style={{ width: `${miPerfil.porcentaje}%` }}
                ></div>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-4">
              {miPerfil.iconosRecientes.length > 0 ? (
                miPerfil.iconosRecientes.map((IconoComponent, index) => (
                  <div key={index} className={`p-1.5 rounded-lg ${coloresIconos[index % coloresIconos.length]}`}>
                    <IconoComponent className="w-4 h-4" />
                  </div>
                ))
              ) : (
                <div className="p-1.5 bg-white/10 text-white/50 rounded-lg"><Star className="w-4 h-4" /></div>
              )}
              <span className="text-xs text-white/60 ml-2">
                {miPerfil.totalLogros > 0 ? `+${miPerfil.totalLogros} logros` : 'Sin logros aún'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <Link href="/profile" onClick={onClose} className="text-xs font-medium text-accent hover:text-white flex items-center transition-colors">
                Ver perfil <ChevronRight className="w-4 h-4 ml-1" />
              </Link>
              {/* <Link href="/logros" onClick={onClose} className="text-xs font-medium text-accent hover:text-white flex items-center transition-colors">
                Ver panel de logros <ChevronRight className="w-4 h-4 ml-1" />
              </Link> */}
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
            <div className="w-10 h-3 bg-emerald-500 rounded-full opacity-80"></div>
          </div>

          <div className="space-y-4">
            {cargando && <p className="text-xs text-muted-foreground text-center py-4">Cargando...</p>}
            
            {amigosAceptados.length === 0 && !cargando && peticionesRecibidas.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-2">No tienes amigos añadidos.</p>
            )}

            {amigosAceptados.map(amigo => (
              <div key={amigo.id} className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center font-bold uppercase text-foreground">
                    {amigo.nombre.charAt(0)}
                  </div>
                  {amigo.estudiando_ahora && (
                    <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-background rounded-full"></div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground leading-tight truncate">{amigo.nombre}</p>
                  <p className={`text-xs truncate ${amigo.estudiando_ahora ? 'text-rose-500/80' : 'text-muted-foreground'}`}>
                    {amigo.estudiando_ahora ? `Estudiando en ${amigo.nombre_sala}` : 'Desconectado'}
                  </p>
                </div>
              </div>
            ))}

            {peticionesRecibidas.map(pet => (
              <div key={pet.id} className="flex items-center gap-3 bg-accent/10 p-2.5 rounded-xl border border-accent/20">
                <div className="w-10 h-10 rounded-full bg-amber-400 flex items-center justify-center font-bold text-black uppercase shrink-0">
                  {pet.nombre.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground leading-tight truncate">{pet.nombre}</p>
                  <p className="text-xs text-muted-foreground truncate">Quiere ser tu amigo/a</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => aceptarPeticion(pet.id)} className="p-1.5 bg-emerald-500 text-white rounded-md hover:bg-emerald-600 transition-colors">
                    <Check className="w-4 h-4" />
                  </button>
                  <button 
                  onClick={() => rechazarPeticion(pet.id)} 
                  className="p-1.5 bg-muted text-muted-foreground rounded-md hover:bg-destructive hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button className="w-full mt-5 py-2 bg-accent/10 text-accent font-semibold rounded-lg text-sm hover:bg-accent/20 transition-colors">
            Invitar a amigos
          </button>
        </div>

        {/* SECCIÓN 3: FOOTER */}
        <div className="p-2 flex items-center gap-2 bg-muted/20">
          <Link href="/ajustes" onClick={onClose} className="flex-1 flex items-center justify-center gap-2 p-2 rounded-md hover:bg-muted text-sm font-medium text-foreground transition-colors">
            <Settings className="w-4 h-4" /> Ajustes
          </Link>
          <button 
            onClick={handleCerrarSesion}
            className="flex-1 flex items-center justify-center gap-2 p-2 rounded-md hover:bg-destructive/10 text-sm font-medium text-destructive transition-colors"
          >
            <LogOut className="w-4 h-4" /> Cerrar sesión
          </button>
        </div>
      </div>
    </>
  );
}