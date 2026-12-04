'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  UserPlus,
  X,
} from 'lucide-react';

export interface SolicitudEnviadaInfo {
  id: string;
  nombre: string;
  avatar_url?: string;
}

interface ModalInvitarAmigoProps {
  abierto: boolean;
  onCerrar: () => void;
  onSolicitudEnviada?: (receptor: SolicitudEnviadaInfo) => void;
}

function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, '\\$&');
}

export default function ModalInvitarAmigo({
  abierto,
  onCerrar,
  onSolicitudEnviada,
}: ModalInvitarAmigoProps) {
  const [usuarioInput, setUsuarioInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setUsuarioInput('');
    setError(null);
    setExito(null);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const manejarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !enviando) {
        onCerrar();
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [abierto, enviando, onCerrar]);

  if (!abierto) return null;

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) {
      console.debug('[ModalInvitarAmigo] Submission skipped: already sending.');
      return;
    }

    const nombreLimpio = usuarioInput.trim().replace(/^@+/, '');
    if (!nombreLimpio) {
      console.debug('[ModalInvitarAmigo] Submission stopped: username is empty.');
      setError('Introduce un nombre de usuario.');
      return;
    }

    console.debug('[ModalInvitarAmigo] Starting friend request.');
    setEnviando(true);
    setError(null);
    setExito(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        console.debug('[ModalInvitarAmigo] Submission stopped: no authenticated user.');
        setError('Debes iniciar sesión para enviar solicitudes.');
        return;
      }

      // 1. Buscar perfil por nombre (sin distinguir mayúsculas)
      console.debug('[ModalInvitarAmigo] Searching for recipient profile.');
      const { data: perfiles, error: errorPerfil } = await supabase
        .from('perfiles')
        .select('id, nombre, avatar_url')
        .ilike('nombre', escaparLike(nombreLimpio))
        .limit(2);

      if (errorPerfil) {
        console.error('[ModalInvitarAmigo] Profile search failed:', errorPerfil);
        setError('Error al buscar el usuario. Inténtalo de nuevo.');
        return;
      }

      const receptor =
        perfiles?.find(
          (p) => p.nombre?.toLowerCase() === nombreLimpio.toLowerCase()
        ) ?? perfiles?.[0];

      if (!receptor || !receptor.nombre) {
        console.debug('[ModalInvitarAmigo] Submission stopped: recipient profile not found.');
        setError(`No existe ningún usuario con el nombre "@${nombreLimpio}".`);
        return;
      }

      if (receptor.id === user.id) {
        console.debug('[ModalInvitarAmigo] Submission stopped: recipient is the current user.');
        setError('No puedes enviarte una solicitud de amistad a ti mismo.');
        return;
      }

      // 2. Comprobar si ya existe relación en cualquiera de los dos sentidos
      console.debug('[ModalInvitarAmigo] Checking for an existing friendship.');
      const { data: relacionExistente, error: errorRelacion } = await supabase
        .from('amistades')
        .select('id, solicitante_id, receptor_id, estado')
        .or(
          `and(solicitante_id.eq.${user.id},receptor_id.eq.${receptor.id}),and(solicitante_id.eq.${receptor.id},receptor_id.eq.${user.id})`
        )
        .maybeSingle();

      if (errorRelacion) {
        console.error('[ModalInvitarAmigo] Friendship check failed:', errorRelacion);
        setError('No se pudo comprobar el estado de amistad.');
        return;
      }

      if (relacionExistente) {
        console.debug('[ModalInvitarAmigo] Existing friendship found:', relacionExistente.estado);
        if (relacionExistente.estado === 'aceptada') {
          setError(`Ya eres amigo/a de @${receptor.nombre}.`);
          return;
        }
        if (relacionExistente.estado === 'pendiente') {
          if (relacionExistente.solicitante_id === user.id) {
            setError(
              `Ya tienes una solicitud pendiente con @${receptor.nombre}.`
            );
          } else {
            setError(
              `@${receptor.nombre} ya te envió una solicitud. Puedes aceptarla desde el menú.`
            );
          }
          return;
        }

        // Si estaba rechazada previamente, se reactiva como pendiente
        const { error: errorReactivar } = await supabase
          .from('amistades')
          .update({
            solicitante_id: user.id,
            receptor_id: receptor.id,
            estado: 'pendiente',
          })
          .eq('id', relacionExistente.id);

        if (errorReactivar) {
          console.error('[ModalInvitarAmigo] Reactivating friendship request failed:', errorReactivar);
          setError('No se pudo enviar la solicitud de amistad.');
          return;
        }
      } else {
        // 3. Insertar nueva solicitud de amistad
        console.debug('[ModalInvitarAmigo] Creating a new friendship request.');
        const { error: errorInsert } = await supabase.from('amistades').insert({
          solicitante_id: user.id,
          receptor_id: receptor.id,
          estado: 'pendiente',
        });

        if (errorInsert) {
          console.error('[ModalInvitarAmigo] Creating friendship request failed:', errorInsert);
          setError('No se pudo enviar la solicitud de amistad.');
          return;
        }
      }

      console.debug('[ModalInvitarAmigo] Friend request sent successfully.');
      setExito(`Solicitud de amistad enviada a @${receptor.nombre}.`);
      setUsuarioInput('');
      onSolicitudEnviada?.({
        id: receptor.id,
        nombre: receptor.nombre,
        avatar_url: receptor.avatar_url ?? undefined,
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={(e) => {
        e.stopPropagation();
        if (!enviando) onCerrar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-invitar-amigo"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-accent/15 text-accent">
              <UserPlus className="w-4 h-4" />
            </div>
            <h2
              id="titulo-invitar-amigo"
              className="text-base font-bold text-foreground"
            >
              Añadir amigo
            </h2>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            disabled={enviando}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mb-4">
          Introduce el nombre de usuario de tu compañero para enviarle una
          solicitud de amistad.
        </p>

        <form onSubmit={manejarEnvio} className="space-y-3">
          <div>
            <label
              htmlFor="input-nombre-amigo"
              className="block text-xs font-medium text-foreground mb-1.5"
            >
              Nombre de usuario
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                @
              </span>
              <input
                id="input-nombre-amigo"
                type="text"
                value={usuarioInput}
                onChange={(e) => {
                  setUsuarioInput(e.target.value);
                  if (error) setError(null);
                  if (exito) setExito(null);
                }}
                placeholder="gabrieltest"
                autoFocus
                disabled={enviando}
                className="w-full rounded-xl border border-border bg-muted/30 pl-7 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {exito && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600 dark:text-emerald-400"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{exito}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCerrar}
              disabled={enviando}
              className="px-3.5 py-2 rounded-xl border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={enviando || !usuarioInput.trim()}
              className="px-4 py-2 rounded-xl bg-accent text-accent-foreground text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {enviando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {enviando ? 'Enviando...' : 'Enviar solicitud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}