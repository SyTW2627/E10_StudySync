import Header from '@/components/dashboard/Header';
import StatsBar from '@/components/dashboard/StatsBar';
import { Suspense } from 'react';
import { Star } from 'lucide-react';
import RoomsList from '@/components/dashboard/RoomList';

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 lg:px-8 mt-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-8">
          <h1 className="text-4xl font-extrabold text-primary max-w-2xl leading-tight">
            Encuentra tu sala y empieza a{' '}
            <span className="text-accent">sincronizar</span> con tus estudios
          </h1>
          <div className="flex items-center gap-3 shrink-0">
            <button className="px-4 py-2 text-sm font-semibold text-primary border border-border rounded-lg hover:bg-muted/50 transition-colors">
              Unirse con código
            </button>
            <button className="px-4 py-2 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2">
              Crear sala <span>→</span>
            </button>
          </div>
        </div>

        <StatsBar />

        <div className="mt-8 mb-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold text-primary flex items-center gap-2">
              <Star className="w-5 h-5 text-accent" />
              Tus salas
            </h2>
            <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2.5 py-1 rounded-full">
              3 activas
            </span>
          </div>
          <button className="text-sm font-semibold text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
            Ver todas <span>→</span>
          </button>
        </div>

        {/* Carga dinámica de base de datos */}
        <Suspense
          fallback={
            <div className="flex justify-center p-12 text-muted-foreground animate-pulse">
              Consultando salas en Supabase...
            </div>
          }
        >
          <RoomsList />
        </Suspense>
      </main>
    </div>
  );
}
