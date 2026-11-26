'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Phone,
  MonitorUp,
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
import { PomodoroEstado } from '@/lib/salas/pomodoro-actions';
import PomodoroTimer from './PomodoroTimer';
import ChatSala from './ChatSala';
import ReproductorMusica from './ReproductorMusica';
import FavoritoAsignaturaButton from './FavoriteButton';
import PanelFicheros from './PanelFicheros';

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
  ficherosIniciales?: FicheroSala[];
};

export default function SalaEstudioClient({
  sala,
  nombreUsuario,
  esAdmin,
  pomodoroInicial,
  esFavorita,
  userId,
  ficherosIniciales = [],
}: Props) {
  const router = useRouter();
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [ficherosSala, setFicherosSala] = useState<FicheroSala[]>(ficherosIniciales);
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
    try {
      const res = await abandonarSala(sala.id);
      if (res?.error) {
        console.error('Error en abandonarSala:', res.error);
      }
    } finally {
      router.push(destino);
    }
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50">
      {/* COLUMNA IZQUIERDA (Principal) */}
      <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden min-w-0">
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

          <div className="relative isolate flex-1 rounded-xl overflow-hidden border border-slate-100 min-h-0">
            <Whiteboard
              salaId={sala.id}
              userId={userId}
              nombreUsuario={nombreUsuario}
            />
          </div>
        </section>

        {/* Archivos de la sesión */}
        <PanelFicheros
          key={sesionId ?? 'inicial'}
          salaId={sala.id}
          usuarioActualId={userId}
          esAdmin={esAdmin}
          ficherosIniciales={ficherosIniciales}
          onFicherosChange={setFicherosSala}
        />
      </div>

      {/* COLUMNA DERECHA */}
      <aside className="w-80 xl:w-96 bg-[#0d1629] p-4 flex flex-col gap-3 shrink-0 h-full">
        <PomodoroTimer
          salaId={sala.id}
          pomodoroInicial={pomodoroInicial}
          esAdmin={esAdmin}
          nombreAdmin={sala.creador}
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