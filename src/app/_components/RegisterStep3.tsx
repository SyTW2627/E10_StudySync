'use client';

import { useActionState, useEffect, useState } from 'react';
import { Search, GraduationCap, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { guardarGrado } from '@/lib/auth/registro/register3-actions';
import { createClient } from '@/lib/supabase/client';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Grado } from '@/types/domain';

const CURSOS = [1, 2, 3, 4] as const;



export default function RegisterStep3() {
  const [grados, setGrados] = useState<Grado[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [gradoId, setGradoId] = useState<number | null>(null);
  const [curso, setCurso] = useState<number | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    createClient()
      .from('grados')
      .select('*')
      .order('nombre')
      .then(({ data }) => {
        if (data) setGrados(data);
        setCargando(false);
      });
  }, []);

  const filtrados = grados.filter((g) =>
    g.nombre.toLowerCase().includes(busqueda.toLowerCase()),
  );

  const [estado, accion, enviando] = useActionState<ResultadoAccion, FormData>(
    (_prev, fd) => guardarGrado(fd),
    {},
  );

  return (
    <form action={accion} className="space-y-6">
      <input type="hidden" name="grado_id" value={gradoId ?? ''} />
      <input type="hidden" name="curso"    value={curso    ?? ''} />

      {/* Cabecera */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold tracking-widest text-accent uppercase">
            Paso 3 de 3
          </p>
          <p className="text-xs text-muted-foreground">Cuenta · Verificación · Grado</p>
        </div>
        <div className="flex gap-1.5 mb-6">
          <div className="h-1 flex-1 rounded-full bg-accent" />
          <div className="h-1 flex-1 rounded-full bg-accent" />
          <div className="h-1 flex-1 rounded-full bg-accent" />
        </div>
        <h1 className="text-2xl font-semibold text-primary">¿Qué estás estudiando?</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Elige tu grado para recomendarte salas y compañeros.
        </p>
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar entre los grados de la ULL"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Lista de grados */}
      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {cargando ? (
          <p className="text-sm text-muted-foreground text-center py-4">Cargando grados…</p>
        ) : filtrados.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Sin resultados.</p>
        ) : (
          filtrados.map((g) => {
            const sel = gradoId === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGradoId(g.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border text-left transition-all ${
                  sel ? 'border-accent bg-accent/5' : 'border-border hover:border-accent/40'
                }`}
              >
                <div className={`flex-shrink-0 w-8 h-8 rounded-md flex items-center justify-center ${
                  sel ? 'bg-accent/10' : 'bg-muted'
                }`}>
                  <GraduationCap size={16} className={sel ? 'text-accent' : 'text-muted-foreground'} />
                </div>
                <span className={`flex-1 text-sm font-medium ${sel ? 'text-primary' : 'text-foreground'}`}>
                  {g.nombre}
                </span>
                {sel && <Check size={16} className="text-accent flex-shrink-0" />}
              </button>
            );
          })
        )}
      </div>

      {/* Selector de curso */}
      <div>
        <p className="text-sm font-medium text-primary mb-2">Curso actual</p>
        <div className="grid grid-cols-4 gap-2">
          {CURSOS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCurso(c)}
              className={`py-2 rounded-lg text-sm font-medium border transition-all ${
                curso === c
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border text-muted-foreground hover:border-accent/40'
              }`}
            >
              {c}º
            </button>
          ))}
        </div>
      </div>

      {estado.error && (
        <p role="alert" className="text-sm text-destructive">{estado.error}</p>
      )}

      <button
        type="submit"
        disabled={enviando || !gradoId || !curso}
        className="w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
      >
        {enviando ? 'Guardando…' : 'Empezar a estudiar →'}
      </button>
      <p className="text-center text-sm text-muted-foreground/70">
        ¿Necesitas ayuda?{' '}
        <a href="#" className="text-accent hover:underline">Contacta con nosotros</a>
      </p>
    </form>
  );
}