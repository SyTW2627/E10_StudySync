import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  LogOut,
  MessageSquare,
  Music,
  Pencil,
  Phone,
  ScreenShare,
  Star,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { listarFicherosSala } from '@/lib/ficheros/ficheros-service';
import PanelFicheros from '@/components/salas/PanelFicheros';

type Props = {
  params: Promise<{ id: string }>;
};

export default async function SalaFicherosTestPage({ params }: Props) {
  const { id: salaId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/');

  const [{ data: sala }, { data: participacion }, resFicheros] = await Promise.all([
    supabase
      .from('salas')
      .select('id, nombre, tipo, limite_usuarios, creator_id')
      .eq('id', salaId)
      .maybeSingle(),
    supabase
      .from('participantes')
      .select('perfil_id')
      .eq('sala_id', salaId)
      .eq('perfil_id', user.id)
      .maybeSingle(),
    listarFicherosSala(supabase, salaId),
  ]);

  if (!sala) notFound();

  const esAdmin = sala.creator_id === user.id;
  const esParticipante = Boolean(participacion);

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50">
      {/* Columna principal izquierda: cabecera + pizarra placeholder + Archivos de la sesión REAL */}
      <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden min-w-0">
        {/* Cabecera estilo sala real */}
        <header className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-sm shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 shrink-0"
              title="Volver al inicio"
            >
              <ArrowLeft className="w-4 h-4 text-slate-700" />
            </Link>
            <div className="min-w-0">
              <h1 className="font-bold text-slate-900 text-base md:text-lg leading-tight truncate">
                {sala.nombre}
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                <span className="font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full tracking-wider text-[10px] uppercase">
                  Sandbox ficheros
                </span>
                <span className="p-1 rounded-lg border border-slate-200 text-slate-300">
                  <Star className="w-3 h-3" />
                </span>
                <span>Sala {sala.tipo} · vista de prueba aislada</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 opacity-60">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full bg-blue-200 border-2 border-white" />
                <div className="w-8 h-8 rounded-full bg-emerald-200 border-2 border-white" />
                <div className="w-8 h-8 rounded-full bg-amber-200 border-2 border-white" />
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center border-2 border-white">
                  +2
                </div>
              </div>
              <span className="text-xs font-medium text-slate-500">
                1/{sala.limite_usuarios ?? 10}
              </span>
            </div>

            <div className="hidden sm:block w-px h-6 bg-slate-200" />

            <button
              type="button"
              disabled
              className="p-2 border border-slate-200 rounded-xl text-slate-400 opacity-60"
              title="Placeholder llamada"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled
              className="p-2 border border-slate-200 rounded-xl text-slate-400 opacity-60"
              title="Placeholder pantalla"
            >
              <ScreenShare className="w-4 h-4" />
            </button>

            <Link
              href={`/sala/${sala.id}`}
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-colors flex items-center gap-2 text-xs font-bold"
              title="Ir a la sala real"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Sala real</span>
            </Link>
          </div>
        </header>

        {!esParticipante && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-2.5 rounded-2xl text-xs flex items-center gap-2.5 shrink-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Este usuario aún no figura en <code>participantes</code>. Entra una vez en{' '}
              <Link href={`/sala/${sala.id}`} className="underline font-bold">
                /sala/{sala.id}
              </Link>{' '}
              para que el RLS permita subir y listar ficheros.
            </span>
          </div>
        )}

        {/* Placeholder Pizarra colaborativa */}
        <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col p-4 overflow-hidden">
          <div className="flex items-center gap-2.5 mb-3 shrink-0">
            <span className="text-sm font-bold text-slate-900">Pizarra colaborativa</span>
            <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-600 px-2.5 py-0.5 rounded-full">
              Placeholder
            </span>
          </div>
          <div className="flex-1 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 flex flex-col items-center justify-center text-slate-400">
            <Pencil className="w-7 h-7 mb-2 opacity-40" />
            <p className="text-xs font-semibold text-slate-500">
              Área reservada para la pizarra (SCRUM-130)
            </p>
          </div>
        </div>

        {/* Sección REAL: Archivos de la sesión */}
        <PanelFicheros
          salaId={sala.id}
          usuarioActualId={user.id}
          esAdmin={esAdmin}
          ficherosIniciales={resFicheros.data ?? []}
        />
      </div>

      {/* Barra lateral derecha oscura: placeholders Pomodoro, Música y Chat */}
      <aside className="hidden lg:flex w-80 xl:w-96 bg-[#0B1221] p-4 flex-col gap-4 overflow-hidden shrink-0 text-white">
        {/* Placeholder Pomodoro */}
        <div className="rounded-2xl bg-[#4E3556]/80 border border-white/10 p-5 flex flex-col items-center justify-center text-center min-h-[210px] shrink-0">
          <Clock className="w-6 h-6 text-white/60 mb-2" />
          <p className="text-3xl font-black tracking-tight text-white/80">25:00</p>
          <p className="text-xs text-white/60 mt-1">Placeholder · Pomodoro</p>
        </div>

        {/* Placeholder Reproductor Lo-fi */}
        <div className="rounded-2xl bg-white/5 border border-white/10 p-4 flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
            <Music className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white/80 truncate">Placeholder · Música</p>
            <p className="text-[11px] text-white/40 truncate">Reproductor ambiental</p>
          </div>
        </div>

        {/* Placeholder Chat */}
        <div className="flex-1 min-h-0 rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-col items-center justify-center text-center text-white/40">
          <MessageSquare className="w-6 h-6 mb-2 opacity-60" />
          <p className="text-xs font-semibold text-white/70">Placeholder · Chat de la sala</p>
          <p className="text-[11px] mt-1">Se integrará en SCRUM-130</p>
        </div>
      </aside>
    </div>
  );
}