import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProfileSidebar } from '@/components/profile/profile-sidebar';
import { ProfileContent } from '@/components/profile/profile-content';
import type { ActividadDia, HoraAsignatura, Logro, HeatmapStats } from '@/components/profile/profile-content';
import type { AmigoModal } from '@/components/profile/FriendsModal';
import {
  Zap, Moon, Flame, Trophy, Crown, Users, Clock, BookOpen, Timer, Star, Calendar,
} from 'lucide-react';
import Header from '@/components/dashboard/Header';
import { fechaMadrid, horaMadrid, sumarDias } from '@/lib/fechas';

const IconosMap: Record<string, React.ElementType> = {
  zap:      Zap,
  moon:     Moon,
  flame:    Flame,
  trophy:   Trophy,
  crown:    Crown,
  users:    Users,
  clock:    Clock,
  book:     BookOpen,
  timer:    Timer,
  star:     Star,
  calendar: Calendar,
};

function colorParaAmigo(id: string): string {
  const COLORES = [
    '#824C71', '#5B8DB8', '#4CAF7D', '#E07B4A',
    '#7B61D4', '#D4A843', '#4AABB8', '#D45B6B',
  ];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return COLORES[hash % COLORES.length];
}

export default async function ProfilePage() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: perfil } = await supabase
    .from('perfiles')
    .select('*, grados(nombre)')
    .eq('id', user.id)
    .single();

  if (!perfil) redirect('/login');

  const { data: amistades } = await supabase
    .from('amistades')
    .select(`
      solicitante_id, receptor_id,
      solicitante:perfiles!amistades_solicitante_id_fkey(id, nombre, avatar_url),
      receptor:perfiles!amistades_receptor_id_fkey(id, nombre, avatar_url)
    `)
    .or(`solicitante_id.eq.${user.id},receptor_id.eq.${user.id}`)
    .eq('estado', 'aceptada');

  const amigos = (amistades ?? []).map((a) => {
    const esSol = a.solicitante_id === user.id;
    const p     = esSol ? a.receptor : a.solicitante;
    return {
      id:         (p as { id: string } | null)?.id         ?? '',
      nombre:     (p as { nombre: string } | null)?.nombre ?? 'Usuario',
      avatar_url: (p as { avatar_url: string | null } | null)?.avatar_url ?? null,
      color:      colorParaAmigo((p as { id: string } | null)?.id ?? ''),
    };
  });

  // El RLS solo deja leer tus propias sesiones: el estado de los amigos lo da estado_amigos(),
  // que solo devuelve datos de tus amigos (y el nombre de la sala solo si es pública)
  const estadoPorAmigo = new Map<
    string,
    { en_linea: boolean; nombre_sala: string | null; ultima_actividad: string | null }
  >();
  if (amigos.length > 0) {
    const { data: estados } = await supabase.rpc('estado_amigos');
    for (const e of estados ?? []) estadoPorAmigo.set(e.amigo_id, e);
  }

  const amigosEnriquecidos: AmigoModal[] = amigos.map((a) => {
    const estado = estadoPorAmigo.get(a.id);
    return {
      ...a,
      online:        estado?.en_linea ?? false,
      nombre_sala:   estado?.en_linea ? (estado.nombre_sala ?? undefined) : undefined,
      ultimo_activo: estado?.ultima_actividad ?? undefined,
    };
  });

  const minutosTotales = perfil.minutos_totales ?? 0;
  const horas          = Math.floor(minutosTotales / 60);
  const pomodoros      = Math.floor(minutosTotales / 25);

  // Actividad de los últimos 112 días (hoy incluido), con los días en hora de Madrid
  const DIAS_ACTIVIDAD = 112;
  const hoyMadrid = fechaMadrid(new Date());
  const primerDia = sumarDias(hoyMadrid, -(DIAS_ACTIVIDAD - 1));

  const { data: sesionesData } = await supabase
    .from('sesiones')
    .select('entrada, minutos')
    .eq('user_id', user.id)
    // Un día de margen: el filtro va en UTC y los días se cuentan en Madrid
    .gte('entrada', `${sumarDias(primerDia, -1)}T00:00:00Z`)
    .not('minutos', 'is', null);

  const minutosPorFecha: Record<string, number> = {};
  for (const s of sesionesData ?? []) {
    const fecha = fechaMadrid(s.entrada);
    minutosPorFecha[fecha] = (minutosPorFecha[fecha] ?? 0) + (s.minutos ?? 0);
  }

  const actividad: ActividadDia[] = Array.from({ length: DIAS_ACTIVIDAD }, (_, i) => {
    const fecha = sumarDias(primerDia, i);
    return { fecha, minutos: minutosPorFecha[fecha] ?? 0 };
  });

  // Mejor día + racha
  let mejorDiaMinutos = 0;
  let mejorDiaLabel   = '—';
  let rachaActual     = 0;
  let rachaMaxima     = 0;

  for (const dia of actividad) {
    if (dia.minutos > mejorDiaMinutos) {
      mejorDiaMinutos = dia.minutos;
      mejorDiaLabel   = new Date(dia.fecha + 'T12:00:00').toLocaleDateString('es-ES', {
        weekday: 'long', day: 'numeric', month: 'short',
      });
    }
    if (dia.minutos > 0) {
      rachaActual++;
      if (rachaActual > rachaMaxima) rachaMaxima = rachaActual;
    } else {
      rachaActual = 0;
    }
  }

  // Franja favorita 
  const franjas: Record<string, number> = { Mañana: 0, Tarde: 0, Noche: 0 };
  for (const s of sesionesData ?? []) {
    const h = horaMadrid(s.entrada);
    if (h < 13)      franjas['Mañana'] += s.minutos ?? 0;
    else if (h < 20) franjas['Tarde']  += s.minutos ?? 0;
    else             franjas['Noche']  += s.minutos ?? 0;
  }
  const totalFranjas = Object.values(franjas).reduce((a, b) => a + b, 0);
  const franja_favorita = totalFranjas > 0
    ? Object.entries(franjas).sort((a, b) => b[1] - a[1])[0][0]
    : '—';

  const heatmapStats: HeatmapStats = {
    mejor_dia:    mejorDiaMinutos > 0 ? mejorDiaLabel : '—',
    franja_favorita,
    racha_maxima: rachaMaxima,
  };

  const [{ data: todosLogros }, { data: misLogros }] = await Promise.all([
    supabase.from('logros').select('id, icono, nombre, descripcion'),
    supabase.from('usuario_logros').select('logro_id, obtenido_en').eq('user_id', user.id),
  ]);

  const misLogrosMap = new Map((misLogros ?? []).map((l) => [l.logro_id, l.obtenido_en]));

  const logros: Logro[] = (todosLogros ?? []).map((l) => {
    const obtenido_en = misLogrosMap.get(l.id) ?? null;
    return {
      id:             String(l.id),
      icono:          l.icono ?? 'star',
      IconoComponent: IconosMap[l.icono ?? ''] ?? Star,
      nombre:         l.nombre,
      descripcion:    l.descripcion ?? '',
      desbloqueado:   obtenido_en !== null,
      fecha:          obtenido_en
        ? new Date(obtenido_en).toLocaleDateString('es-ES', {
            day: 'numeric', month: 'short', year: 'numeric',
          })
        : '',
    };
  });

  const COLORES_ASIG = [
    'var(--color-mauve)',
    'var(--color-navy)',
    '#4CAF7D',
    '#E07B4A',
    '#5B8DB8',
    '#D4A843',
    '#4AABB8',
    '#D45B6B',
  ];

  const { data: sesionesAsig } = await supabase
    .from('sesiones')
    .select('minutos, salas(asignaturas(nombre))')
    .eq('user_id', user.id)
    .not('salida', 'is', null)
    .not('minutos', 'is', null);

  const minutosPorAsig: Record<string, number> = {};
  for (const s of sesionesAsig ?? []) {
    const nombre = (s.salas as { asignaturas?: { nombre?: string } | null } | null)
      ?.asignaturas?.nombre;
    if (nombre) {
      minutosPorAsig[nombre] = (minutosPorAsig[nombre] ?? 0) + (s.minutos ?? 0);
    }
  }

  const horasAsignatura: HoraAsignatura[] = Object.entries(minutosPorAsig)
    .map(([nombre, min], i) => ({
      nombre,
      horas: Math.round((min / 60) * 10) / 10,
      color: COLORES_ASIG[i % COLORES_ASIG.length],
    }))
    .sort((a, b) => b.horas - a.horas);

  const miembroDesde = new Date(user.created_at).toLocaleDateString('es-ES', {
    month: 'long', year: 'numeric',
  });

  const profile = {
    id:            user.id,
    nombre:        perfil.nombre ?? 'Usuario',
    handle: user.email?.split('@')[0] ?? 'usuario',    avatar_url:    perfil.avatar_url ?? null,
    grado_id:      perfil.grado_id ?? 0,
    grados:        perfil.grados as { nombre: string } | null,
    curso:         perfil.curso ?? null,
    miembro_desde: miembroDesde,
    stats: {
      horas,
      pomodoros,
      amigos: amigos.length,
    },
    amigos_preview: amigosEnriquecidos.slice(0, 4),
    amigos_todos:   amigosEnriquecidos,
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-5 lg:items-start">
          <ProfileSidebar profile={profile} />
          <ProfileContent
            actividad={actividad}
            horas_asignatura={horasAsignatura}
            logros={logros}
            heatmap_stats={heatmapStats}
          />
        </div>
      </div>
    </div>
  );
}
