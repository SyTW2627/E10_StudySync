import Header from '@/components/dashboard/Header';

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6">
        {/* Aquí irán las estadísticas y las salas en los próximos pasos */}
        <p className="text-muted-foreground mt-4">
          Cargando contenido del dashboard...
        </p>
      </main>
    </div>
  );
}
