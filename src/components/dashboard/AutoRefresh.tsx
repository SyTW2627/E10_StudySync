'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Props {
  /** Cada cuánto se vuelven a pedir los datos al servidor mientras la pestaña está visible. */
  intervaloMs?: number;
}

/**
 * Mantiene al día un Server Component (salas activas y participantes del dashboard)
 * sin recargar la página: pide los datos de nuevo cada cierto tiempo y al volver a la pestaña.
 */
export function RefrescoAutomatico({ intervaloMs = 20_000 }: Props) {
  const router = useRouter();

  useEffect(() => {
    const refrescar = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };

    const intervalo = window.setInterval(refrescar, intervaloMs);
    document.addEventListener('visibilitychange', refrescar);
    window.addEventListener('focus', refrescar);

    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', refrescar);
      window.removeEventListener('focus', refrescar);
    };
  }, [router, intervaloMs]);

  return null;
}
