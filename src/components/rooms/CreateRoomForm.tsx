// src/components/salas/CreateRoomForm.tsx
//
// Formulario de crear sala (SCRUM-52). Es lo que va DENTRO del popup (el Dialog lo pone la
// SCRUM-54). Valida con el mismo esquema Zod que la Server Action, así que los errores salen
// bajo cada campo sin esperar al servidor, y la acción vuelve a validar por seguridad.
// Al crear la sala, avisa con onCreada (para cerrar el popup) y lleva a su página.
'use client';

import { startTransition, useActionState, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { crearSala, type ResultadoCrearSala } from '@/lib/rooms/create-room-actions';
import {
  LIMITES_SALA,
  validarFormularioSala,
  type CampoFormularioSala,
} from '@/lib/rooms/schemas';
import { createClient } from '@/lib/supabase/client';

type Opcion = { id: number; nombre: string };

const PRESETS_POMODORO = [
  { etiqueta: 'Clásico (25/5/15)', estudio: '25', corto: '5', largo: '15' },
  { etiqueta: 'Intenso (50/10/20)', estudio: '50', corto: '10', largo: '20' },
];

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

export default function CreateRoomForm({ onCreada }: { onCreada?: (id: string) => void }) {
  const router = useRouter();

  // Los valores son TEXTO, tal como los escribe el usuario; el esquema los convierte
  const [gradoId, setGradoId] = useState('');
  const [asignaturaId, setAsignaturaId] = useState('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipo, setTipo] = useState('publica');
  const [password, setPassword] = useState('');
  const [limiteUsuarios, setLimiteUsuarios] = useState('10');
  const [minutosEstudio, setMinutosEstudio] = useState('25');
  const [minutosDescansoCorto, setMinutosDescansoCorto] = useState('5');
  const [minutosDescansoLargo, setMinutosDescansoLargo] = useState('15');

  // Los errores no salen hasta que el usuario sale del campo o intenta enviar
  const [intentado, setIntentado] = useState(false);
  const [tocados, setTocados] = useState<Partial<Record<CampoFormularioSala, boolean>>>({});

  const [grados, setGrados] = useState<Opcion[] | null>(null);
  const [asignaturas, setAsignaturas] = useState<Opcion[]>([]);

  // Los grados y las asignaturas los puede leer cualquier usuario con sesión
  useEffect(() => {
    let cancelado = false;
    createClient()
      .from('grados')
      .select('id, nombre')
      .order('nombre')
      .then(({ data }) => {
        if (!cancelado) setGrados(data ?? []);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  function alElegirGrado(nuevoGrado: string) {
    setGradoId(nuevoGrado);
    setAsignaturaId('');
    setAsignaturas([]);
    if (!nuevoGrado) return;
    createClient()
      .from('asignaturas')
      .select('id, nombre')
      .eq('grado_id', Number(nuevoGrado))
      .order('nombre')
      .then(({ data }) => setAsignaturas(data ?? []));
  }

  function aplicarPreset(preset: (typeof PRESETS_POMODORO)[number]) {
    setMinutosEstudio(preset.estudio);
    setMinutosDescansoCorto(preset.corto);
    setMinutosDescansoLargo(preset.largo);
  }

  const [estado, accion, creando] = useActionState<ResultadoCrearSala, FormData>(
    async (_anterior, formData) => {
      const r = await crearSala(formData);
      if (r.ok && r.id) {
        onCreada?.(r.id);
        router.push(`/sala/${r.id}`); // entra en la sala que acaba de crear
      }
      return r;
    },
    {},
  );

  // Los errores se DERIVAN de lo escrito en cada render: no hay estado de errores ni efecto
  const validacion = validarFormularioSala({ asignaturaId, nombre, descripcion, tipo, password, limiteUsuarios, minutosEstudio, minutosDescansoCorto, minutosDescansoLargo });
  const errores = validacion.ok ? {} : validacion.errores;

  // Error de un campo: el de Zod (si ya toca mostrarlo) o, si no, el que devolvió el servidor
  function errorDe(c: CampoFormularioSala): string | undefined {
    const deZod = intentado || tocados[c] ? errores[c] : undefined;
    return deZod ?? (estado.campo === c ? estado.error : undefined);
  }
  const tocar = (c: CampoFormularioSala) => () => setTocados((t) => ({ ...t, [c]: true }));
  const propsDe = (c: CampoFormularioSala) => ({
    'aria-invalid': errorDe(c) ? true : undefined,
    'aria-describedby': errorDe(c) ? `error-${c}` : undefined,
    onBlur: tocar(c),
    className: `${campo} ${errorDe(c) ? campoConError : ''}`,
  });

  // Si no es válido, no se llama al servidor. Se envía con onSubmit y no con action={...}:
  // con action, React 19 reinicia el formulario cuando termina y los desplegables vuelven a
  // su primera opción aunque el estado diga otra (pasaba tras un error del servidor).
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIntentado(true);
    if (!validacion.ok) return;
    const datos = new FormData(e.currentTarget);
    startTransition(() => accion(datos)); // dentro de una transición, para que «creando» se actualice
  }

  // Un error general (sin campo) sale encima del botón
  const errorGeneral = estado.error && !estado.campo ? estado.error : undefined;

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="sala-nombre" className="text-sm font-medium">Nombre de la sala</label>
        <input
          id="sala-nombre"
          name="nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={LIMITES_SALA.nombre.max}
          placeholder="Álgebra: repaso de matrices"
          {...propsDe('nombre')}
        />
        <MensajeCampo id="error-nombre" mensaje={errorDe('nombre')} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sala-descripcion" className="text-sm font-medium">Descripción (opcional)</label>
        <textarea
          id="sala-descripcion"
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="sala-grado" className="text-sm font-medium">Grado</label>
          <select
            id="sala-grado"
            value={gradoId}
            disabled={!grados}
            onChange={(e) => alElegirGrado(e.target.value)}
            className={campo}
          >
            <option value="" disabled>{grados ? 'Elige un grado' : 'Cargando…'}</option>
            {grados?.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sala-asignatura" className="text-sm font-medium">Asignatura</label>
          <select
            id="sala-asignatura"
            name="asignaturaId"
            value={asignaturaId}
            disabled={asignaturas.length === 0}
            onChange={(e) => setAsignaturaId(e.target.value)}
            {...propsDe('asignaturaId')}
          >
            <option value="" disabled>{asignaturas.length ? 'Elige una asignatura' : 'Elige antes el grado'}</option>
            {asignaturas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
          <MensajeCampo id="error-asignaturaId" mensaje={errorDe('asignaturaId')} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sala-limite" className="text-sm font-medium">Máximo de participantes</label>
        <input
          id="sala-limite"
          name="limiteUsuarios"
          type="number"
          value={limiteUsuarios}
          onChange={(e) => setLimiteUsuarios(e.target.value)}
          min={LIMITES_SALA.participantes.min}
          max={LIMITES_SALA.participantes.max}
          {...propsDe('limiteUsuarios')}
        />
        <MensajeCampo id="error-limiteUsuarios" mensaje={errorDe('limiteUsuarios')} />
      </div>

      <div className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">Temporizador Pomodoro (min)</span>
          <div className="flex gap-1.5">
            {PRESETS_POMODORO.map((preset) => {
              const activo =
                minutosEstudio === preset.estudio &&
                minutosDescansoCorto === preset.corto &&
                minutosDescansoLargo === preset.largo;
              return (
                <button
                  key={preset.etiqueta}
                  type="button"
                  onClick={() => aplicarPreset(preset)}
                  className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                    activo
                      ? 'border-accent bg-accent text-accent-foreground font-medium'
                      : 'bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {preset.etiqueta}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor="sala-minutos-estudio" className="text-xs font-medium text-muted-foreground">
              Estudio
            </label>
            <input
              id="sala-minutos-estudio"
              name="minutosEstudio"
              type="number"
              value={minutosEstudio}
              onChange={(e) => setMinutosEstudio(e.target.value)}
              min={LIMITES_SALA.pomodoro.estudio.min}
              max={LIMITES_SALA.pomodoro.estudio.max}
              {...propsDe('minutosEstudio')}
            />
            <MensajeCampo id="error-minutosEstudio" mensaje={errorDe('minutosEstudio')} />
          </div>

          <div className="space-y-1">
            <label htmlFor="sala-minutos-descanso-corto" className="text-xs font-medium text-muted-foreground">
              Desc. corto
            </label>
            <input
              id="sala-minutos-descanso-corto"
              name="minutosDescansoCorto"
              type="number"
              value={minutosDescansoCorto}
              onChange={(e) => setMinutosDescansoCorto(e.target.value)}
              min={LIMITES_SALA.pomodoro.descansoCorto.min}
              max={LIMITES_SALA.pomodoro.descansoCorto.max}
              {...propsDe('minutosDescansoCorto')}
            />
            <MensajeCampo id="error-minutosDescansoCorto" mensaje={errorDe('minutosDescansoCorto')} />
          </div>

          <div className="space-y-1">
            <label htmlFor="sala-minutos-descanso-largo" className="text-xs font-medium text-muted-foreground">
              Desc. largo
            </label>
            <input
              id="sala-minutos-descanso-largo"
              name="minutosDescansoLargo"
              type="number"
              value={minutosDescansoLargo}
              onChange={(e) => setMinutosDescansoLargo(e.target.value)}
              min={LIMITES_SALA.pomodoro.descansoLargo.min}
              max={LIMITES_SALA.pomodoro.descansoLargo.max}
              {...propsDe('minutosDescansoLargo')}
            />
            <MensajeCampo id="error-minutosDescansoLargo" mensaje={errorDe('minutosDescansoLargo')} />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sala-tipo" className="text-sm font-medium">Privacidad</label>
        <select id="sala-tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} {...propsDe('tipo')}>
          <option value="publica">Pública: aparece en el listado</option>
          <option value="privada">Privada: se entra con contraseña</option>
        </select>
      </div>

      {tipo === 'privada' && (
        <div className="space-y-1.5">
          <label htmlFor="sala-password" className="text-sm font-medium">
            Contraseña ({LIMITES_SALA.password.min} a {LIMITES_SALA.password.max} caracteres)
          </label>
          <input
            id="sala-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            {...propsDe('password')}
          />
          <MensajeCampo id="error-password" mensaje={errorDe('password')} />
        </div>
      )}

      {errorGeneral && (
        <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-center text-sm font-medium text-destructive">
          {errorGeneral}
        </p>
      )}

      <button
        type="submit"
        disabled={creando}
        className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:opacity-90 disabled:opacity-60"
      >
        {creando ? 'Creando sala…' : 'Crear sala →'}
      </button>
    </form>
  );
}