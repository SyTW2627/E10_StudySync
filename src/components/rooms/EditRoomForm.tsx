// src/components/salas/EditarSalaForm.tsx
//
// Formulario de editar una sala (SCRUM-55): nombre, descripción y límite de participantes. El tipo,
// la contraseña y la asignatura no se pueden cambiar (la base de datos no lo permite).
// Valida con el mismo esquema que la Server Action. Solo debe mostrarse a quien creó la sala.
'use client';

import { startTransition, useActionState, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { editarSala, type ResultadoSala } from '@/lib/salas/edit-delete-room-actions';
import { LIMITES_SALA, validarEdicionSala, type CampoEdicionSala } from '@/lib/salas/schemas-create-delete';

export type SalaEditable = {
  id: string;
  nombre: string;
  descripcion: string | null;
  limite_usuarios: number;
};

const campo = 'w-full rounded-md border bg-background px-3 py-2 text-sm';
const campoConError = 'border-destructive focus-visible:ring-destructive';

function MensajeCampo({ id, mensaje }: { id: string; mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p id={id} role="alert" className="text-[13px] text-destructive">
      {mensaje}
    </p>
  );
}

export default function EditarSalaForm({
  sala,
  ocupados,
  onGuardada,
}: {
  sala: SalaEditable;
  ocupados: number; // participantes que hay ahora: el límite no puede bajar de ahí
  onGuardada?: () => void;
}) {
  const router = useRouter();

  const [nombre, setNombre] = useState(sala.nombre);
  const [descripcion, setDescripcion] = useState(sala.descripcion ?? '');
  const [limiteUsuarios, setLimiteUsuarios] = useState(String(sala.limite_usuarios));
  const [intentado, setIntentado] = useState(false);
  const [tocados, setTocados] = useState<Partial<Record<CampoEdicionSala, boolean>>>({});

  const [estado, accion, guardando] = useActionState<ResultadoSala, FormData>(
    async (_anterior, formData) => {
      const r = await editarSala(formData);
      if (r.ok) {
        onGuardada?.();
        router.refresh(); // la página de la sala vuelve a pedir los datos
      }
      return r;
    },
    {},
  );

  // Los errores se DERIVAN de lo escrito en cada render: no hay estado de errores ni efecto
  const validacion = validarEdicionSala({ nombre, descripcion, limiteUsuarios }, ocupados);
  const errores = validacion.ok ? {} : validacion.errores;

  function errorDe(c: CampoEdicionSala): string | undefined {
    const deZod = intentado || tocados[c] ? errores[c] : undefined;
    return deZod ?? (estado.campo === c ? estado.error : undefined);
  }
  const propsDe = (c: CampoEdicionSala) => ({
    'aria-invalid': errorDe(c) ? true : undefined,
    'aria-describedby': errorDe(c) ? `error-${c}` : undefined,
    onBlur: () => setTocados((t) => ({ ...t, [c]: true })),
    className: `${campo} ${errorDe(c) ? campoConError : ''}`,
  });

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIntentado(true);
    if (!validacion.ok) return;
    const datos = new FormData(e.currentTarget);
    startTransition(() => accion(datos));
  }

  const errorGeneral = estado.error && !estado.campo ? estado.error : undefined;

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <input type="hidden" name="salaId" value={sala.id} />

      <div className="space-y-1.5">
        <label htmlFor="editar-nombre" className="text-sm font-medium">Nombre de la sala</label>
        <input
          id="editar-nombre"
          name="nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={LIMITES_SALA.nombre.max}
          {...propsDe('nombre')}
        />
        <MensajeCampo id="error-nombre" mensaje={errorDe('nombre')} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="editar-descripcion" className="text-sm font-medium">Descripción (opcional)</label>
        <textarea
          id="editar-descripcion"
          name="descripcion"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          maxLength={LIMITES_SALA.descripcionMax}
          rows={2}
          {...propsDe('descripcion')}
        />
        <p className="text-right text-xs text-muted-foreground">
          {descripcion.length}/{LIMITES_SALA.descripcionMax}
        </p>
        <MensajeCampo id="error-descripcion" mensaje={errorDe('descripcion')} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="editar-limite" className="text-sm font-medium">Máximo de participantes</label>
        <input
          id="editar-limite"
          name="limiteUsuarios"
          type="number"
          value={limiteUsuarios}
          onChange={(e) => setLimiteUsuarios(e.target.value)}
          min={Math.max(LIMITES_SALA.participantes.min, ocupados)}
          max={LIMITES_SALA.participantes.max}
          {...propsDe('limiteUsuarios')}
        />
        <p className="text-xs text-muted-foreground">Ahora hay {ocupados} en la sala.</p>
        <MensajeCampo id="error-limiteUsuarios" mensaje={errorDe('limiteUsuarios')} />
      </div>

      {errorGeneral && (
        <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-center text-sm font-medium text-destructive">
          {errorGeneral}
        </p>
      )}
      {estado.ok && !guardando && (
        <p role="status" className="text-center text-sm text-muted-foreground">Cambios guardados.</p>
      )}

      <button
        type="submit"
        disabled={guardando}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:opacity-90 disabled:opacity-60"
      >
        {guardando ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </form>
  );
}