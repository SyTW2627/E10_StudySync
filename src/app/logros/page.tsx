"use client";

import { useState, useEffect } from 'react';
import Header from '@/components/dashboard/Header';
import {
  Zap, Sunrise, Moon, Flame, Trophy, Crown, Users, Clock,
  BookOpen, Timer, Star, Calendar, Check, Loader2
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type LogroBD = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
  icono: string | null;
  tipo_metrica: string;
  cantidad_requerida: number;
  xp_recompensa: number;
};

type UsuarioLogroBD = {
  logro_id: number;
  obtenido_en: string;
};

const IconosMap: Record<string, React.ElementType> = {
  'zap': Zap, 'sunrise': Sunrise, 'moon': Moon, 'flame': Flame,
  'trophy': Trophy, 'crown': Crown, 'users': Users, 'clock': Clock,
  'book': BookOpen, 'timer': Timer, 'star': Star, 'calendar': Calendar
};

const fmtFechaMadrid = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const fmtHoraMadrid = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid',
  hour: 'numeric',
  hourCycle: 'h23',
});

function calcularRachaDias(fechasSalida: string[]): number {
  const diasUnicos = new Set(
    fechasSalida.map((iso) => fmtFechaMadrid.format(new Date(iso)))
  );

  const hoyStr = fmtFechaMadrid.format(new Date());
  const [y, m, d] = hoyStr.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));

  let racha = 0;
  while (diasUnicos.has(cursor.toISOString().slice(0, 10))) {
    racha++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return racha;
}

export default function LogrosPage() {
  const [filtro, setFiltro] = useState('todos');

  const [logrosDB, setLogrosDB] = useState<LogroBD[]>([]);
  const [logrosUsuario, setLogrosUsuario] = useState<UsuarioLogroBD[]>([]);
  const [xpTotal, setXpTotal] = useState(0);

  // Diccionario centralizado para el progreso del usuario
  const [statsUsuario, setStatsUsuario] = useState<Record<string, number>>({
    horas: 0,
    sesiones: 0,
    madrugadas: 0,
    racha_dias: 0,
    salas_creadas: 0
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLogros() {
      try {
        const supabase = createClient();

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const [
          { data: catalogoLogros },
          { data: misLogros },
          { data: perfil },
          { data: sesionesCompletadas },
          { count: totalSalasCreadas }
        ] = await Promise.all([
          supabase
            .from('logros')
            .select('*')
            .order('cantidad_requerida', { ascending: true }),
          supabase
            .from('usuario_logros')
            .select('logro_id, obtenido_en')
            .eq('user_id', user.id),
          supabase
            .from('perfiles')
            .select('minutos_totales, puntos_experiencia')
            .eq('id', user.id)
            .maybeSingle(),
          supabase
            .from('sesiones')
            .select('entrada, salida')
            .eq('user_id', user.id)
            .not('salida', 'is', null),
          supabase
            .from('salas')
            .select('id', { count: 'exact', head: true })
            .eq('creator_id', user.id),
        ]);

        if (catalogoLogros) setLogrosDB(catalogoLogros as unknown as LogroBD[]);
        if (misLogros) setLogrosUsuario(misLogros);

        if (perfil) {
          setXpTotal(perfil.puntos_experiencia || 0);
        }

        const listaSesiones = sesionesCompletadas ?? [];
        const madrugadas = listaSesiones.filter(
          (s) => Number(fmtHoraMadrid.format(new Date(s.entrada))) < 8
        ).length;
        const rachaDias = calcularRachaDias(
          listaSesiones.map((s) => s.salida as string)
        );

        setStatsUsuario({
          horas: Math.floor((perfil?.minutos_totales || 0) / 60),
          sesiones: listaSesiones.length,
          madrugadas,
          racha_dias: rachaDias,
          salas_creadas: totalSalasCreadas ?? 0,
        });

      } catch (error) {
        console.error("Error al cargar logros:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchLogros();
  }, []);

  const logrosProcesados = logrosDB.map(logro => {
    const registroObtenido = logrosUsuario.find(ul => ul.logro_id === logro.id);
    const meta = Math.max(logro.cantidad_requerida, 1);

    // Leemos el progreso específico para el tipo de métrica de este logro
    const progresoActual = Math.min(statsUsuario[logro.tipo_metrica] || 0, meta);

    let estado = 'bloqueado';
    if (registroObtenido) {
      estado = 'desbloqueado';
    } else if (progresoActual > 0) {
      estado = 'en_progreso';
    }

    let fechaFormateada = '';
    if (registroObtenido) {
      const fecha = new Date(registroObtenido.obtenido_en);
      fechaFormateada = `Conseguido el ${fecha.getDate()} ${fecha.toLocaleString('es', { month: 'short' })}`;
    }

    return {
      ...logro,
      meta,
      estado,
      fechaFormateada,
      progresoActual,
      xp: logro.xp_recompensa ?? 50,
      IconoComponent: IconosMap[logro.icono ?? ''] || Star
    };
  });

  const logrosFiltrados = logrosProcesados.filter(logro =>
    filtro === 'todos' ? true : logro.estado === filtro
  );

  const conteos = {
    todos: logrosProcesados.length,
    desbloqueado: logrosProcesados.filter(l => l.estado === 'desbloqueado').length,
    en_progreso: logrosProcesados.filter(l => l.estado === 'en_progreso').length,
    bloqueado: logrosProcesados.filter(l => l.estado === 'bloqueado').length,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:p-6 lg:px-8 mt-2 sm:mt-4">

        <div className="bg-primary rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg mb-8">
          <div className="flex items-center gap-6 w-full md:w-auto flex-1">
            <div className="w-20 h-20 rounded-full border-4 border-white/20 border-t-accent flex items-center justify-center bg-white/5 shrink-0">
              <span className="text-4xl font-black text-primary-foreground">
                {Math.floor(xpTotal / 500) + 1}
              </span>
            </div>
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-bold text-primary-foreground mb-2">
                Nivel {Math.floor(xpTotal / 500) + 1} · Estudiante constante
              </h1>
              <p className="text-primary-foreground/70 text-sm mb-4">
                {statsUsuario.horas} h de estudio en total · {conteos.desbloqueado} de {conteos.todos} logros
              </p>
              <div className="w-full max-w-md">
                <div className="flex justify-between text-xs text-primary-foreground/80 font-medium mb-1.5">
                  <span>{xpTotal} / {((Math.floor(xpTotal / 500) + 1) * 500)} XP</span>
                  <span>Nivel {Math.floor(xpTotal / 500) + 2}</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all duration-500"
                    style={{ width: `${(xpTotal % 500) / 5}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: 'todos', label: 'Todos', count: conteos.todos },
            { id: 'desbloqueado', label: 'Desbloqueados', count: conteos.desbloqueado },
            { id: 'en_progreso', label: 'En progreso', count: conteos.en_progreso },
            { id: 'bloqueado', label: 'Bloqueados', count: conteos.bloqueado }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                filtro === f.id
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-transparent text-muted-foreground border-border hover:bg-muted'
              }`}
            >
              {f.label} · {f.count}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {logrosFiltrados.map(logro => (
            <div key={logro.id} className="bg-card border border-border rounded-xl p-5 shadow-sm flex flex-col hover:shadow-md transition-all">

              <div className="flex items-start justify-between mb-4">
                <div className={`p-3 rounded-xl ${logro.estado === 'desbloqueado' ? 'bg-accent text-accent-foreground shadow-sm' : 'bg-muted text-muted-foreground'}`}>
                  <logro.IconoComponent className="w-6 h-6" />
                </div>

                {logro.estado === 'desbloqueado' && (
                  <span className="flex items-center gap-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                    <Check className="w-3 h-3" /> Desbloqueado
                  </span>
                )}
                {logro.estado === 'en_progreso' && (
                  <span className="bg-accent/10 text-accent text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                    En progreso
                  </span>
                )}
                {logro.estado === 'bloqueado' && (
                  <span className="bg-muted text-muted-foreground text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                    Bloqueado
                  </span>
                )}
              </div>

              <h3 className="font-bold text-card-foreground mb-1">{logro.nombre}</h3>
              <p className="text-xs text-muted-foreground mb-6 flex-1">{logro.descripcion}</p>

              <div className="mt-auto">
                <div className="flex items-end justify-between mb-2">
                  <span className="text-xs font-bold text-card-foreground">
                    {logro.estado === 'desbloqueado'
                      ? logro.fechaFormateada
                      : `${logro.progresoActual} / ${logro.meta}`
                    }
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">+{logro.xp} XP</span>
                </div>

                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-1000 ${
                      logro.estado === 'desbloqueado' ? 'bg-emerald-500' :
                      logro.estado === 'en_progreso' ? 'bg-accent' : 'bg-transparent'
                    }`}
                    style={{
                      width: logro.estado === 'desbloqueado'
                        ? '100%'
                        : `${Math.min((logro.progresoActual / logro.meta) * 100, 100)}%`
                    }}
                  ></div>
                </div>
              </div>

            </div>
          ))}
        </div>
      </main>
    </div>
  );
}