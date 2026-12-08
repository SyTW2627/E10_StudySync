import Header from '@/components/dashboard/Header';
import { StatsBar } from '@/components/dashboard/StatsBar';
import { Suspense } from 'react';
import { Star } from 'lucide-react';
import { RoomsList } from '@/components/dashboard/RoomList';
import { CreateRoomButton } from '@/components/salas/CreateRoomButton';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { UnirseConCodigoDialog } from '@/components/salas/JoinWithCodeDialog';
import { RefrescoAutomatico } from '@/components/dashboard/RefrescoAutomatico';

export default async function DashboardPage() {
  const supabase = await createClient();

  const [{ count }, { data: { user } }] = await Promise.all([
    supabase.from('salas').select('id', { count: 'exact', head: true }).eq('activa', true),
    supabase.auth.getUser(),
  ]);

  let asignaturasFav: number[] = [];
  if (user) {
    const { data: favs } = await supabase
      .from('favoritos_asignaturas')
      .select('asignatura_id')
      .eq('user_id', user.id);
      asignaturasFav = favs?.map(f => Number(f.asignatura_id)) ?? [];  
    }

  const modo = asignaturasFav.length > 0 ? 'favoritos' : 'recomendadas';
  const salasActivas = count ?? 0;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <RefrescoAutomatico />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 sm:p-6 lg:px-8 mt-2 sm:mt-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8">
          <h1 className="text-4xl font-extrabold text-primary max-w-2xl leading-tight">
            Encuentra tu sala y empieza a{' '}
            <span className="text-accent">sincronizar</span> con tus estudios
          </h1>
          <div className="flex items-center gap-3 shrink-0">
            <UnirseConCodigoDialog />
            <CreateRoomButton />
          </div>
        </div>

        <StatsBar />

        <div className="mt-8 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold text-primary flex items-center gap-2">
              <Star className="w-5 h-5 text-accent" />
              {modo === 'favoritos' ? 'Tus salas' : 'Recomendadas para ti'}
            </h2>
            <span className="bg-green-100 text-green-700 text-xs font-bold px-2.5 py-1 rounded-full">
              {salasActivas === 1 ? '1 activa' : `${salasActivas} activas`}
            </span>
          </div>
          <Link
            href="/explore-rooms"
            className="group text-sm font-semibold text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
          >
            Ver todas <span className="transition-transform group-hover:translate-x-1">→</span>
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="flex justify-center p-12 text-muted-foreground animate-pulse">
              Consultando salas en Supabase...
            </div>
          }
        >
          <RoomsList asignaturaIds={asignaturasFav} modo={modo} />
        </Suspense>
      </main>
    </div>
  );
}