'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import { toggleFavoritoAsignatura } from '@/lib/salas/favorites-actions';

interface FavoritoAsignaturaButtonProps {
  asignaturaId: number;
  esFavorita: boolean;
}

export default function FavoritoAsignaturaButton({
  asignaturaId,
  esFavorita: inicial,
}: FavoritoAsignaturaButtonProps) {
  const [favorita, setFavorita] = useState(inicial);
  const [cargando, setCargando] = useState(false);

  async function handleClick() {
    if (cargando) return;
    setCargando(true);
    setFavorita((prev) => !prev);

    const { error } = await toggleFavoritoAsignatura(asignaturaId, favorita);
    if (error) {
      console.error('Error al actualizar favorito:', error);
      setFavorita((prev) => !prev);
    }
    setCargando(false);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={cargando}
      aria-pressed={favorita}
      title={favorita ? 'Quitar asignatura de favoritos' : 'Marcar asignatura favorita'}
      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
    >
      <Star
        className={`w-3.5 h-3.5 transition-colors ${
          favorita ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
        }`}
      />
    </button>
  );
}