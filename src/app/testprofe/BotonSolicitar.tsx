'use client';

// TEMPORAL: solo para probar solicitarSerProfesor con una cuenta que ya tiene sesión. NO SE SUBE.
import { startTransition, useActionState } from 'react';
import { useRouter } from 'next/navigation';

import { solicitarSerProfesor } from '@/lib/auth/registro/solicitud-profesor-actions';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';

export default function BotonSolicitar() {
  const router = useRouter();
  const [estado, accion, enviando] = useActionState<ResultadoAccion, FormData>(async () => {
    const r = await solicitarSerProfesor();
    router.refresh(); // vuelve a pedir la lista de solicitudes
    return r;
  }, {});

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={enviando}
        onClick={() => startTransition(() => accion(new FormData()))}
        className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-60"
      >
        {enviando ? 'Enviando…' : 'Solicitar ser profesor'}
      </button>
      {estado.error && <p role="alert" className="text-sm text-destructive">Error: {estado.error}</p>}
      {estado.ok && <p role="status" className="text-sm">Hecho. {estado.aviso ?? 'Solicitud enviada.'}</p>}
    </div>
  );
}