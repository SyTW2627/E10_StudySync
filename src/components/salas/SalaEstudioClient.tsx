'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Phone,
  MonitorUp,
  LogOut,
  Music,
  Pause,
  SkipBack,
  SkipForward,
  Upload,
  FileText,
} from 'lucide-react';
import {
  iniciarSesionSala,
  finalizarSesionSala,
  type ResumenSesion,
} from '@/lib/salas/sesiones-actions';
import ModalSalidaSala from './ModalSalidaSala';
import { PomodoroEstado } from '@/lib/salas/pomodoro-actions';
import PomodoroTimer from './PomodoroTimer';
import ChatSala from './ChatSala';
import FavoritoAsignaturaButton from './FavoriteButton';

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
  };
  nombreUsuario: string;
  esAdmin: boolean;
  pomodoroInicial: PomodoroEstado;
  esFavorita: boolean;
  userId: string;
};

const ARCHIVOS_MOCK = [
  { nombre: 'TeoríaDeConjuntos.pdf', meta: 'PDF · 2,4 MB' },
  { nombre: 'Examen2024Enero.pdf', meta: 'PDF · 860 KB' },
  { nombre: 'AlgebraRelacional.docx', meta: 'DOCX · 1,1 MB' },
  { nombre: 'EjerciciosResueltos.pdf', meta: 'PDF · 3,2 MB' },
  { nombre: 'Pruebaspararertre.pdf', meta: 'PDF · 2,0 MB' },
];

export default function SalaEstudioClient({
  sala,
  nombreUsuario,
  esAdmin,
  pomodoroInicial,
  esFavorita,
  userId,
}: Props) {
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [mostrarModalSalida, setMostrarModalSalida] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [resumenSalida, setResumenSalida] = useState<ResumenSesion | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function registrarEntrada() {
      const res = (await iniciarSesionSala(sala.id)) as {
        error?: string | null;
        data?: { id: string } | null;
      } | null;
      if (res?.error) {
        console.error('Error en iniciarSesionSala:', res.error);
        return;
      }
      if (!cancelado && res?.data) {
        setSesionId(res.data.id);
      }
    }

    registrarEntrada();

    return () => {
      cancelado = true;
    };
  }, [sala.id]);

  const manejarSalida = async () => {
    if (saliendo) return;
    setSaliendo(true);
    setErrorGuardado(null);

    if (sesionId) {
      const res = await finalizarSesionSala(sesionId, sala.id);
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

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50">
      {/* COLUMNA IZQUIERDA (Principal) */}
      <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden">
        {/* Cabecera de la sala */}
        <header className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={manejarSalida}
              disabled={saliendo}
              title="Salir de la sala"
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 shrink-0 disabled:opacity-50 cursor-pointer"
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
                {sala.asignaturaId !== null && (
                  <FavoritoAsignaturaButton
                    asignaturaId={sala.asignaturaId}
                    esFavorita={esFavorita}
                  />
                )}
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
              onClick={manejarSalida}
              disabled={saliendo}
              title="Salir de la sala"
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-colors flex items-center gap-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">
                {saliendo ? 'Saliendo...' : 'Salir'}
              </span>
            </button>
          </div>
        </header>

        {/* Pizarra Colaborativa */}
        <section className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm p-4 min-h-0">
          <div className="flex items-center gap-3 mb-3 shrink-0">
            <h2 className="text-sm font-bold text-slate-800">
              Pizarra colaborativa
            </h2>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
              En vivo
            </span>
          </div>

          <div className="flex-1 rounded-xl overflow-hidden border border-slate-100 min-h-0">
            <Whiteboard
              salaId={sala.id}
              userId={userId}
              nombreUsuario={nombreUsuario}
            />
          </div>
        </section>

        {/* Archivos de la sesión */}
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
            {ARCHIVOS_MOCK.map((archivo) => (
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

      {/* COLUMNA DERECHA */}
      <aside className="w-80 xl:w-96 bg-[#0d1629] p-4 flex flex-col gap-3 shrink-0 h-full">
        <PomodoroTimer
          salaId={sala.id}
          pomodoroInicial={pomodoroInicial}
          esAdmin={esAdmin}
          nombreAdmin={sala.creador}
        />

        {/* Reproductor de Música (maquetado) */}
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

        <ChatSala salaId={sala.id} userId={userId} nombreUsuario={nombreUsuario} />
      </aside>

      {/* Modal de resumen al salir */}
      {mostrarModalSalida && (
        <ModalSalidaSala
          nombreUsuario={nombreUsuario}
          nombreSala={sala.nombre}
          resumen={resumenSalida}
          errorGuardado={errorGuardado}
        />
      )}
    </div>
  );
}
