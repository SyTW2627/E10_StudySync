'use client';

import { useState, useTransition } from 'react';
import { Check, X, Clock, UserCheck, UserX, Loader2 } from 'lucide-react';
import { aprobarSolicitud, rechazarSolicitud } from '@/lib/admin/requests-actions';

type Solicitud = {
  id: string;
  user_id: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  created_at: string;
  perfiles: { nombre: string | null } | null;
};

type Tab = 'pendiente' | 'aprobada' | 'rechazada';

const TAB_LABELS: Record<Tab, string> = {
  pendiente: 'Pendientes',
  aprobada: 'Aprobadas',
  rechazada: 'Rechazadas',
};

const TAB_ICONS: Record<Tab, React.ReactNode> = {
  pendiente: <Clock className="w-4 h-4" />,
  aprobada: <UserCheck className="w-4 h-4" />,
  rechazada: <UserX className="w-4 h-4" />,
};

function formatFecha(iso: string) {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function TarjetaSolicitud({
  solicitud,
  onAprobar,
  onRechazar,
}: {
  solicitud: Solicitud;
  onAprobar?: () => void;
  onRechazar?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [accion, setAccion] = useState<'aprobar' | 'rechazar' | null>(null);

  function handleAprobar() {
    setAccion('aprobar');
    startTransition(async () => {
      const { error } = await aprobarSolicitud(solicitud.id, solicitud.user_id);
      if (error) {
        console.error(error);
        setAccion(null);
      } else {
        onAprobar?.();
      }
    });
  }

  function handleRechazar() {
    setAccion('rechazar');
    startTransition(async () => {
      const { error } = await rechazarSolicitud(solicitud.id);
      if (error) {
        console.error(error);
        setAccion(null);
      } else {
        onRechazar?.();
      }
    });
  }

  const nombre = solicitud.perfiles?.nombre ?? 'Usuario desconocido';

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4 transition-opacity"
         style={{ opacity: pending ? 0.5 : 1 }}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
          {nombre.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-foreground truncate">{nombre}</p>
          <p className="text-xs text-muted-foreground">Solicitado el {formatFecha(solicitud.created_at)}</p>
        </div>
      </div>

      {solicitud.estado === 'pendiente' && (
        <div className="flex gap-2 shrink-0">
          <button
            onClick={handleRechazar}
            disabled={pending}
            title="Rechazar solicitud"
            className="flex items-center gap-1.5 rounded-lg border border-red-400 bg-transparent px-3 py-1.5 text-sm font-medium text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors dark:border-red-500 dark:text-red-400 dark:hover:bg-red-500/10"
          >
            {pending && accion === 'rechazar' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <X className="w-3.5 h-3.5" />
            )}
            Rechazar
          </button>
          <button
            onClick={handleAprobar}
            disabled={pending}
            title="Aprobar solicitud"
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {pending && accion === 'aprobar' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            Aprobar
          </button>
        </div>
      )}

      {solicitud.estado === 'aprobada' && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600 px-3 py-1 text-xs font-medium text-emerald-600 dark:border-emerald-500/60 dark:text-emerald-400">
          <Check className="w-3 h-3" /> Aprobado
        </span>
      )}

      {solicitud.estado === 'rechazada' && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400 px-2.5 py-1 text-xs font-medium text-red-500 dark:border-red-500/60 dark:text-red-400">
          <X className="w-3 h-3" /> Rechazado
        </span>
      )}
    </div>
  );
}

export default function AdminSolicitudesClient({
  solicitudes: inicial,
}: {
  solicitudes: Solicitud[];
}) {
  const [solicitudes, setSolicitudes] = useState(inicial);
  const [tabActiva, setTabActiva] = useState<Tab>('pendiente');

  function moverSolicitud(id: string, nuevoEstado: 'aprobada' | 'rechazada') {
    setSolicitudes((prev) =>
      prev.map((s) => (s.id === id ? { ...s, estado: nuevoEstado } : s)),
    );
  }

  const counts: Record<Tab, number> = {
    pendiente: solicitudes.filter((s) => s.estado === 'pendiente').length,
    aprobada:  solicitudes.filter((s) => s.estado === 'aprobada').length,
    rechazada: solicitudes.filter((s) => s.estado === 'rechazada').length,
  };

  const filtradas = solicitudes.filter((s) => s.estado === tabActiva);

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Panel de administración</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gestiona las solicitudes para convertirse en profesor
        </p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-xl border border-border bg-muted p-1">
        {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setTabActiva(tab)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tabActiva === tab
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {TAB_ICONS[tab]}
            {TAB_LABELS[tab]}
            {counts[tab] > 0 && (
              <span className={`ml-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                tabActiva === tab && tab === 'pendiente'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted-foreground/20 text-muted-foreground'
              }`}>
                {counts[tab]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <div className="text-4xl opacity-30">{tabActiva === 'pendiente' ? '🎉' : '—'}</div>
          <p className="text-sm text-muted-foreground">
            {tabActiva === 'pendiente'
              ? 'No hay solicitudes pendientes'
              : `No hay solicitudes ${tabActiva === 'aprobada' ? 'aprobadas' : 'rechazadas'} aún`}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtradas.map((s) => (
            <TarjetaSolicitud
              key={s.id}
              solicitud={s}
              onAprobar={() => moverSolicitud(s.id, 'aprobada')}
              onRechazar={() => moverSolicitud(s.id, 'rechazada')}
            />
          ))}
        </div>
      )}
    </main>
  );
}
