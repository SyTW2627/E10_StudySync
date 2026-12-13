// src/components/salas/EliminarSalaBoton.tsx
//
// Botón de eliminar una sala (SCRUM-55), con confirmación en dos pasos: borrar es irreversible.
// Solo debe mostrarse a quien creó la sala. Al eliminarla, vuelve a la página principal.
'use client';

import { startTransition, useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';

import { eliminarSala, type ResultadoSala } from '@/lib/salas/edit-delete-room-actions';

export default function EliminarSalaBoton({
  salaId,
  nombre,
  ocupados,
  onEliminada,
}: {
  salaId: string;
  nombre: string;
  ocupados: number; // personas que hay ahora en la sala
  onEliminada?: () => void;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);

  const [estado, accion, eliminando] = useActionState<ResultadoSala, FormData>(
    async (_anterior, formData) => {
      const r = await eliminarSala(formData);
      if (r.ok) {
        onEliminada?.();
        router.push('/'); // la sala ya no existe: fuera de su página
      }
      return r;
    },
    {},
  );

  function confirmar() {
    const datos = new FormData();
    datos.set('salaId', salaId);
    startTransition(() => accion(datos));
  }

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="rounded-lg border border-destructive px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10"
      >
        Eliminar sala
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label="Confirmar eliminación" className="space-y-3 rounded-lg border border-destructive/40 p-4">
      <p className="text-sm">
        Vas a eliminar <strong>«{nombre}»</strong>. Se borrarán sus mensajes, su pizarra y sus ficheros
        {ocupados > 1 ? `, y se expulsará a las ${ocupados - 1} personas que hay dentro` : ''}. Esta acción no se
        puede deshacer.
      </p>
      {estado.error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {estado.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={confirmar}
          disabled={eliminando}
          className="rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {eliminando ? 'Eliminando…' : 'Sí, eliminar'}
        </button>
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          disabled={eliminando}
          className="rounded-lg border px-4 py-2 text-sm hover:bg-muted disabled:opacity-60"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}