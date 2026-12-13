'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  EVENTO_MENSAJE,
  MAX_LONGITUD_MENSAJE,
  anadirMensaje,
  crearMensaje,
  esMensajeValido,
  formatearHora,
  validarContenido,
  type MensajeChat,
} from '@/lib/salas/chat';

type Canal = ReturnType<ReturnType<typeof createClient>['channel']>;

type Props = { salaId: string; userId: string; nombreUsuario: string; fasePomodoro?: string };

export default function ChatSala({ salaId, userId, nombreUsuario, fasePomodoro }: Props) {
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [conectados, setConectados] = useState(1);
  const canalRef = useRef<Canal | null>(null);
  const finalRef = useRef<HTMLDivElement | null>(null);

  const [concentracion, setConcentracion] = useState(false);
  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem('studysync_study_prefs') ?? '{}');
      setConcentracion(!!prefs.concentration);
    } catch {}
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const canal = supabase.channel(`chat-${salaId}`, {
      config: { broadcast: { self: false, ack: true }, presence: { key: userId } },
    });
    canalRef.current = canal;

    canal
      .on('broadcast', { event: EVENTO_MENSAJE }, ({ payload }) => {
        if (!esMensajeValido(payload)) return;
        setMensajes((prev) => anadirMensaje(prev, payload));
      })
      .on('presence', { event: 'sync' }, () => {
        setConectados(Math.max(1, Object.keys(canal.presenceState()).length));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          canal.track({ nombre: nombreUsuario });
        }
      });

    return () => {
      canalRef.current = null;
      supabase.removeChannel(canal);
    };
  }, [salaId, userId, nombreUsuario]);

  useEffect(() => {
    finalRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [mensajes]);

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const canal = canalRef.current;
    if (enviando || !canal) return;

    const validacion = validarContenido(texto);
    if (!validacion.ok) {
      setError(validacion.error);
      return;
    }

    setEnviando(true);
    setError(null);
    const mensaje = crearMensaje(userId, nombreUsuario, validacion.contenido);
    const resultado = await canal.send({ type: 'broadcast', event: EVENTO_MENSAJE, payload: mensaje });
    setEnviando(false);

    if (resultado !== 'ok') {
      setError('No se pudo enviar el mensaje. Inténtalo de nuevo.');
      return;
    }
    setMensajes((prev) => anadirMensaje(prev, mensaje));
    setTexto('');
  };

  const modoConcentracionActivo = concentracion && fasePomodoro === 'estudio';

  return (
    <div className="h-[28rem] lg:h-auto lg:flex-1 bg-[#152036] rounded-2xl border border-slate-700/70 flex flex-col overflow-hidden min-h-0">
      <div className="px-4 py-3 border-b border-slate-700/70 flex justify-between items-center shrink-0">
        <h3 className="text-xs font-bold text-white flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-purple-300" />
          Chat de la sala
        </h3>
        <span
          className="text-xs text-slate-400 flex items-center gap-1"
          title="Personas conectadas al chat"
          data-testid="chat-conectados"
        >
          <Users className="w-3.5 h-3.5" /> {conectados}
        </span>
      </div>

      {modoConcentracionActivo ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center px-4">
          <p className="text-xs font-semibold text-white">Modo concentración activo</p>
          <p className="text-[11px] text-slate-400">
            El chat se oculta durante los bloques de estudio.
          </p>
        </div>
      ) : (
        <>
          <div
            className="flex-1 p-4 overflow-y-auto flex flex-col gap-3.5"
            role="log"
            aria-live="polite"
            aria-label="Mensajes del chat"
          >
            {mensajes.length === 0 && (
              <p className="text-xs text-slate-500 text-center my-auto">
                Aún no hay mensajes. ¡Saluda a tus compañeros!
              </p>
            )}

            {mensajes.map((m) => {
              const propio = m.autorId === userId;
              return (
                <div key={m.id} className={`flex flex-col gap-1 ${propio ? 'items-end' : 'items-start'}`}>
                  <span className="text-[11px] text-slate-400">
                    <strong className="text-slate-200 font-semibold">{propio ? 'Tú' : m.autorNombre}</strong>{' '}
                    {formatearHora(m.enviadoEn)}
                  </span>
                  <div
                    className={`text-xs leading-relaxed py-2 px-3 rounded-2xl max-w-[92%] whitespace-pre-wrap break-words ${
                      propio
                        ? 'bg-purple-300 text-slate-950 rounded-tr-sm'
                        : 'bg-slate-800/90 text-slate-200 rounded-tl-sm'
                    }`}
                  >
                    {m.contenido}
                  </div>
                </div>
              );
            })}
            <div ref={finalRef} />
          </div>

          <form onSubmit={enviar} className="p-3 border-t border-slate-700/70 shrink-0">
            {error && (
              <p role="alert" className="text-[11px] text-red-300 mb-2">
                {error}
              </p>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={MAX_LONGITUD_MENSAJE}
                placeholder="Escribe un mensaje..."
                aria-label="Escribe un mensaje"
                className="flex-1 bg-slate-900/90 border border-slate-700 rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
              />
              <button
                type="submit"
                disabled={enviando || !texto.trim()}
                aria-label="Enviar mensaje"
                className="w-9 h-9 bg-purple-300 hover:bg-purple-200 rounded-xl flex items-center justify-center text-slate-950 transition-colors shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}