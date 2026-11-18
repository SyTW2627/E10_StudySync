'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Phone,
  MonitorUp,
  LogOut,
  PenTool,
  Eraser,
  Square,
  Type,
  Music,
  Pause,
  SkipBack,
  SkipForward,
  Send,
  Upload,
  FileText,
  Clock,
  Timer,
  Users,
  Flame,
  Trophy,
  CheckCircle2,
  MessageSquare,
  Crown,
  X,
} from 'lucide-react';
import {
  iniciarSesionSala,
  finalizarSesionSala,
} from '@/lib/salas/sesiones-actions';

type Props = {
  sala: {
    id: string;
    nombre: string;
    tipo: string;
    limiteUsuarios: number;
    asignatura: string;
    creador: string;
  };
  nombreUsuario: string;
};

function formatearDuracion(minutosTotales: number) {
  if (minutosTotales < 60) return `${minutosTotales} min`;
  const horas = Math.floor(minutosTotales / 60);
  const minutos = minutosTotales % 60;
  return minutos > 0 ? `${horas} h ${minutos} min` : `${horas} h`;
}

export default function SalaEstudioClient({ sala, nombreUsuario }: Props) {
  const router = useRouter();

  const [sesionId, setSesionId] = useState<string | null>(null);
  const [horaEntrada, setHoraEntrada] = useState<Date | null>(null);
  const [minutosEstudiados, setMinutosEstudiados] = useState(0);
  const [mostrarModalSalida, setMostrarModalSalida] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    let cancelado = false;

    async function registrarEntrada() {
      const res = await iniciarSesionSala(sala.id);
      if (!cancelado && res?.data) {
        setSesionId(res.data.id);
        setHoraEntrada(new Date(res.data.entrada));
      }
    }

    registrarEntrada();

    return () => {
      cancelado = true;
    };
  }, [sala.id]);

  const abrirModalSalida = () => {
    if (horaEntrada) {
      const diffMinutos = Math.max(
        0,
        Math.floor((Date.now() - horaEntrada.getTime()) / 60000)
      );
      setMinutosEstudiados(diffMinutos);
    }
    setMostrarModalSalida(true);
  };

  const confirmarSalida = async (destino: '/' | '/historial' = '/') => {
    if (saliendo) return;
    setSaliendo(true);

    try {
      if (sesionId) {
        await finalizarSesionSala(sesionId);
      }
      router.push(destino);
    } finally {
      setSaliendo(false);
    }
  };

  const archivosMock = [
    { nombre: 'TeoríaDeConjuntos.pdf', meta: 'PDF · 2,4 MB' },
    { nombre: 'Examen2024Enero.pdf', meta: 'PDF · 860 KB' },
    { nombre: 'AlgebraRelacional.docx', meta: 'DOCX · 1,1 MB' },
    { nombre: 'EjerciciosResueltos.pdf', meta: 'PDF · 3,2 MB' },
    { nombre: 'Pruebaspararertre.pdf', meta: 'PDF · 2,0 MB' },
  ];

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50">
      <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden">
        <header className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={abrirModalSalida}
              title="Salir de la sala"
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-slate-700" />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-slate-900 text-base md:text-lg leading-tight truncate">
                {sala.nombre}
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                <span className="font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full tracking-wider text-[10px] uppercase">
                  {sala.asignatura}
                </span>
                <span>
                  Sala {sala.tipo} · creada por @{sala.creador}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full bg-blue-200 border-2 border-white" />
                <div className="w-8 h-8 rounded-full bg-emerald-200 border-2 border-white" />
                <div className="w-8 h-8 rounded-full bg-amber-200 border-2 border-white" />
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center border-2 border-white">
                  +2
                </div>
              </div>
              <span className="text-xs font-medium text-slate-500">
                1/{sala.limiteUsuarios}
              </span>
            </div>

            <div className="hidden sm:block w-px h-6 bg-slate-200" />

            <button
              title="Llamada de voz (próximamente)"
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              title="Compartir pantalla (próximamente)"
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
            >
              <MonitorUp className="w-4 h-4" />
            </button>
            <button
              onClick={abrirModalSalida}
              title="Salir de la sala"
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-colors flex items-center gap-2 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Salir</span>
            </button>
          </div>
        </header>

        <section className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm p-4 min-h-0">
          <div className="flex items-center justify-between mb-3 shrink-0">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-bold text-slate-800">
                Pizarra colaborativa
              </h2>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                En vivo
              </span>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 p-1.5 rounded-xl text-white">
              <button className="p-1.5 bg-slate-700 rounded-lg cursor-pointer">
                <PenTool className="w-3.5 h-3.5" />
              </button>
              <button className="p-1.5 hover:bg-slate-700 rounded-lg cursor-pointer">
                <Eraser className="w-3.5 h-3.5" />
              </button>
              <button className="p-1.5 hover:bg-slate-700 rounded-lg cursor-pointer">
                <Square className="w-3.5 h-3.5" />
              </button>
              <button className="p-1.5 hover:bg-slate-700 rounded-lg cursor-pointer">
                <Type className="w-3.5 h-3.5" />
              </button>
              <div className="w-px h-4 bg-slate-700 mx-1" />
              <span className="w-4 h-4 rounded-full bg-purple-400 border-2 border-white mx-0.5 cursor-pointer" />
              <span className="w-4 h-4 rounded-full bg-violet-400 mx-0.5 cursor-pointer" />
              <span className="w-4 h-4 rounded-full bg-emerald-400 mx-0.5 cursor-pointer" />
              <span className="w-4 h-4 rounded-full bg-black border border-slate-600 mx-0.5 cursor-pointer" />
            </div>
          </div>

          <div className="flex-1 rounded-xl border border-slate-100 flex items-center justify-center bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px]">
            <span className="text-slate-400 font-medium text-sm bg-white/80 px-4 py-2 rounded-full border border-slate-200">
              Espacio para la pizarra colaborativa
            </span>
          </div>
        </section>

        <section className="shrink-0">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-bold text-slate-800">
                Archivos de la sesión
              </h2>
              <span className="text-xs text-slate-400">
                5 archivos · 9,6 MB
              </span>
            </div>
            <button className="text-xs text-purple-700 font-semibold hover:underline cursor-pointer">
              Ver todo
            </button>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-1">
            {archivosMock.map((archivo) => (
              <div
                key={archivo.nombre}
                className="min-w-[148px] max-w-[148px] border border-slate-200 rounded-2xl p-3 bg-white hover:border-purple-300 cursor-pointer transition-colors shrink-0"
              >
                <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center text-purple-600 mb-2.5">
                  <FileText className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-slate-800 truncate">
                  {archivo.nombre}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {archivo.meta}
                </p>
              </div>
            ))}

            <button className="min-w-[148px] border-2 border-purple-200 border-dashed rounded-2xl p-3 bg-purple-50/70 flex flex-col items-center justify-center cursor-pointer hover:bg-purple-100/70 transition-colors text-purple-700 shrink-0">
              <div className="w-8 h-8 bg-purple-200 rounded-full flex items-center justify-center mb-2">
                <Upload className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold">Subir archivo</span>
            </button>
          </div>
        </section>
      </div>

      <aside className="w-80 xl:w-96 bg-[#0d1629] p-4 flex flex-col gap-3 shrink-0 h-full">
        {/* Placeholder Pomodoro */}
        <div className="bg-[#6b486b] rounded-2xl p-5 text-white shadow-lg shrink-0">
          <div className="flex justify-between items-center mb-3">
            <span className="inline-flex items-center gap-1.5 bg-white/95 text-[#6b486b] text-[11px] font-bold px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Estudio
            </span>
            <span className="text-xs font-medium text-white/75">
              Bloque 2 de 4
            </span>
          </div>

          <div className="text-[52px] font-black tracking-tight text-center leading-none my-3 tabular-nums">
            35:58
          </div>

          <div className="grid grid-cols-4 gap-1.5 mb-4">
            <div className="h-1.5 rounded-full bg-white" />
            <div className="h-1.5 rounded-full bg-white" />
            <div className="h-1.5 rounded-full bg-purple-300/70" />
            <div className="h-1.5 rounded-full bg-white/25" />
          </div>

          <div className="flex gap-2">
            <button className="flex-1 bg-white text-slate-900 font-bold text-sm py-2.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer">
              Pausar
            </button>
            <button
              title="Saltar fase"
              className="w-11 bg-white/90 text-slate-900 rounded-xl flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-center text-white/70 mt-3 flex items-center justify-center gap-1.5">
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Solo @{sala.creador} (admin) controla el temporizador
            </span>
          </p>
        </div>

        <div className="bg-[#152036] rounded-2xl p-3 flex items-center gap-3 border border-slate-700/70 shrink-0">
          <div className="w-10 h-10 bg-indigo-400/90 rounded-xl flex items-center justify-center text-slate-950 shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white truncate">
              Querido tiempo
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Lucho RK · Lo-fi
            </p>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <button className="hover:text-white cursor-pointer">
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button className="w-7 h-7 rounded-full bg-slate-200 text-slate-900 flex items-center justify-center hover:bg-white cursor-pointer">
              <Pause className="w-3.5 h-3.5 fill-current" />
            </button>
            <button className="hover:text-white cursor-pointer">
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-[#152036] rounded-2xl border border-slate-700/70 flex flex-col overflow-hidden min-h-0">
          <div className="px-4 py-3 border-b border-slate-700/70 flex justify-between items-center shrink-0">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-purple-300" />
              Chat de la sala
            </h3>
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> 6
            </span>
          </div>

          <div className="flex-1 p-4 overflow-y-auto flex flex-col gap-3.5">
            <div className="flex flex-col gap-1 items-start">
              <span className="text-[11px] text-slate-400">
                <strong className="text-slate-200 font-semibold">Rebeca</strong>{' '}
                16:42
              </span>
              <div className="bg-slate-800/90 text-slate-200 text-xs leading-relaxed py-2 px-3 rounded-2xl rounded-tl-sm max-w-[92%]">
                ¿Alguien me explica la diferencia simétrica?
              </div>
            </div>

            <div className="flex flex-col gap-1 items-start">
              <span className="text-[11px] text-slate-400">
                <strong className="text-slate-200 font-semibold">Gilberto</strong>{' '}
                16:43
              </span>
              <div className="bg-slate-800/90 text-slate-200 text-xs leading-relaxed py-2 px-3 rounded-2xl rounded-tl-sm max-w-[92%]">
                Lo que está en A o en B, pero no en ambos. Lo dibujo en la
                pizarra.
              </div>
            </div>

            <div className="flex flex-col gap-1 items-start">
              <span className="text-[11px] text-slate-400">
                <strong className="text-slate-200 font-semibold">Alma</strong>{' '}
                16:45
              </span>
              <div className="bg-slate-800/90 text-slate-200 text-xs leading-relaxed py-2 px-3 rounded-2xl rounded-tl-sm max-w-[92%]">
                ¡Gracias! Subo mis ejercicios resueltos a archivos.
              </div>
            </div>
          </div>

          <div className="p-3 border-t border-slate-700/70 shrink-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Escribe un mensaje..."
                className="flex-1 bg-slate-900/90 border border-slate-700 rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
              />
              <button className="w-9 h-9 bg-purple-300 hover:bg-purple-200 rounded-xl flex items-center justify-center text-slate-950 transition-colors shrink-0 cursor-pointer">
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {mostrarModalSalida && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden relative">
            <button
              onClick={() => setMostrarModalSalida(false)}
              disabled={saliendo}
              aria-label="Seguir en la sala"
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-7 text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4 text-purple-700">
                <Trophy className="w-7 h-7" />
              </div>

              <h2 className="text-2xl font-black text-slate-900 mb-1">
                ¡Buena sesión, {nombreUsuario}!
              </h2>
              <p className="text-sm text-slate-500 mb-6">
                Has salido de {sala.nombre}
              </p>

              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="border border-slate-200 rounded-2xl p-3 text-left">
                  <Clock className="w-4 h-4 text-purple-600 mb-1.5" />
                  <div className="font-bold text-slate-900 text-sm">
                    {formatearDuracion(minutosEstudiados)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Tiempo estudiado
                  </div>
                </div>
                <div className="border border-slate-200 rounded-2xl p-3 text-left">
                  <Timer className="w-4 h-4 text-purple-600 mb-1.5" />
                  <div className="font-bold text-slate-900 text-sm">0</div>
                  <div className="text-[11px] text-slate-500">Pomodoros</div>
                </div>
                <div className="border border-slate-200 rounded-2xl p-3 text-left">
                  <Users className="w-4 h-4 text-purple-600 mb-1.5" />
                  <div className="font-bold text-slate-900 text-sm">1</div>
                  <div className="text-[11px] text-slate-500">Compañeros</div>
                </div>
              </div>

              <div className="mb-5 text-left">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">Nivel 4</span>
                    <span className="text-[11px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                      +120 XP
                    </span>
                  </div>
                  <span className="text-slate-500 font-medium">
                    440 / 500 XP
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
                  <div className="bg-slate-900 h-full w-[64%]" />
                  <div className="bg-purple-300 h-full w-[24%]" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Te faltan 60 XP para llegar al nivel 5
                </p>
              </div>

              <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 flex items-center gap-3.5 text-left mb-6">
                <div className="w-10 h-10 bg-[#7a4b73] rounded-xl flex items-center justify-center text-white shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#7a4b73] tracking-wider uppercase">
                    ¡Logro desbloqueado!
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    Racha de 5 días
                  </p>
                  <p className="text-xs text-slate-500">
                    Has estudiado cinco días seguidos. ¡Sigue así!
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => confirmarSalida('/historial')}
                  disabled={saliendo}
                  className="flex-1 py-2.5 text-sm font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Ver historial
                </button>
                <button
                  onClick={() => confirmarSalida('/')}
                  disabled={saliendo}
                  className="flex-1 py-2.5 text-sm font-bold text-white bg-[#7a4b73] rounded-xl hover:bg-[#653d5f] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {saliendo ? 'Guardando...' : 'Volver al inicio'}
                  {!saliendo && <ArrowRight className="w-4 h-4" />}
                </button>
              </div>

              <p className="text-[11px] text-emerald-700 mt-4 flex items-center justify-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                La sesión se ha guardado en tu historial
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}