"use client";

import { useState } from 'react';
import Header from '@/components/dashboard/Header';
import { 
  Zap, Sunrise, Moon, Flame, Trophy, Crown, Users, Clock, 
  BookOpen, Timer, Star, Calendar, Check 
} from 'lucide-react';


type LogroBD = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
  icono: string;
  horas_requeridas: number;
  xp: number;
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

const DB_LOGROS: LogroBD[] = [
  { id: 1, codigo: 'primera_sesion', nombre: 'Primera sesión', descripcion: 'Completa tu primera sesión de estudio', icono: 'zap', horas_requeridas: 0, xp: 50 },
  { id: 2, codigo: 'madrugador', nombre: 'Madrugador', descripcion: 'Empieza una sesión antes de las 8:00', icono: 'sunrise', horas_requeridas: 0, xp: 100 },
  { id: 3, codigo: 'racha_5', nombre: 'Racha de 5 días', descripcion: 'Estudia cinco días seguidos', icono: 'flame', horas_requeridas: 0, xp: 150 },
  { id: 4, codigo: 'maratonista', nombre: 'Maratonista', descripcion: 'Estudia 10 horas en total', icono: 'trophy', horas_requeridas: 10, xp: 200 },
  { id: 5, codigo: 'anfitrion', nombre: 'Anfitrión', descripcion: 'Crea 5 salas de estudio', icono: 'crown', horas_requeridas: 0, xp: 150 },
  { id: 6, codigo: 'centenario', nombre: 'Centenario', descripcion: 'Alcanza 100 horas de estudio', icono: 'clock', horas_requeridas: 100, xp: 500 },
];

const DB_USUARIO_LOGROS: UsuarioLogroBD[] = [
  { logro_id: 1, obtenido_en: '2023-09-12T10:00:00Z' },
  { logro_id: 2, obtenido_en: '2023-09-24T07:30:00Z' },
];

const HORAS_ESTUDIO_USUARIO = 8.4; 

export default function LogrosPage() {
  const [filtro, setFiltro] = useState('todos');

  const logrosProcesados = DB_LOGROS.map(logro => {
    const registroObtenido = DB_USUARIO_LOGROS.find(ul => ul.logro_id === logro.id);
    
    let estado = 'bloqueado';
    if (registroObtenido) {
      estado = 'desbloqueado';
    } else if (logro.horas_requeridas > 0 && HORAS_ESTUDIO_USUARIO > 0) {
      estado = 'en_progreso';
    }

    let fechaFormateada = '';
    if (registroObtenido) {
      const fecha = new Date(registroObtenido.obtenido_en);
      fechaFormateada = `Conseguido el ${fecha.getDate()} ${fecha.toLocaleString('es', { month: 'short' })}`;
    }

    return {
      ...logro,
      estado,
      fechaFormateada,
      IconoComponent: IconosMap[logro.icono] || Star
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

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 lg:px-8 mt-4">
        
        <div className="bg-[#0A192F] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg mb-8">
          <div className="flex items-center gap-6 w-full md:w-auto flex-1">
            <div className="w-20 h-20 rounded-full border-4 border-white/20 border-t-purple-400 flex items-center justify-center bg-white/5 shrink-0">
              <span className="text-4xl font-black text-white">4</span>
            </div>
            <div className="flex-1">
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">Nivel 4 · Estudiante constante</h1>
              <p className="text-slate-300 text-sm mb-4">
                {HORAS_ESTUDIO_USUARIO} h de estudio en total · {conteos.desbloqueado} de {conteos.todos} logros
              </p>
              <div className="w-full max-w-md">
                <div className="flex justify-between text-xs text-white/80 font-medium mb-1.5">
                  <span>440 / 500 XP</span>
                  <span>Nivel 5</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-400 rounded-full" style={{ width: '88%' }}></div>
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
                  ? 'bg-[#0A192F] text-white border-[#0A192F]' 
                  : 'bg-transparent text-muted-foreground border-border hover:bg-muted'
              }`}
            >
              {f.label} · {f.count}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {logrosFiltrados.map(logro => (
            <div key={logro.id} className="bg-card border border-border rounded-xl p-5 shadow-sm flex flex-col">
              
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 rounded-xl bg-purple-100 text-purple-600">
                  <logro.IconoComponent className="w-6 h-6" />
                </div>
                
                {logro.estado === 'desbloqueado' && (
                  <span className="flex items-center gap-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                    <Check className="w-3 h-3" /> Desbloqueado
                  </span>
                )}
                {logro.estado === 'en_progreso' && (
                  <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                    En progreso
                  </span>
                )}
                {logro.estado === 'bloqueado' && (
                  <span className="bg-gray-100 text-gray-500 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                    Bloqueado
                  </span>
                )}
              </div>
              
              <h3 className="font-bold text-foreground mb-1">{logro.nombre}</h3>
              <p className="text-xs text-muted-foreground mb-6 flex-1">{logro.descripcion}</p>
              
              <div className="mt-auto">
                <div className="flex items-end justify-between mb-2">
                  <span className="text-xs font-bold text-foreground">
                    {logro.estado === 'desbloqueado' ? logro.fechaFormateada : (
                      logro.horas_requeridas > 0 ? `${HORAS_ESTUDIO_USUARIO} / ${logro.horas_requeridas} h` : '0 / 1'
                    )}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">+{logro.xp} XP</span>
                </div>
                
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full ${
                      logro.estado === 'desbloqueado' ? 'bg-emerald-500' : 
                      logro.estado === 'en_progreso' ? 'bg-purple-400' : 'bg-transparent'
                    }`}
                    style={{ 
                      width: logro.estado === 'desbloqueado' ? '100%' : 
                             logro.horas_requeridas > 0 ? `${(HORAS_ESTUDIO_USUARIO / logro.horas_requeridas) * 100}%` : '0%'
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