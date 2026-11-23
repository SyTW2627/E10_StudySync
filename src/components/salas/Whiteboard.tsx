'use client';

import { useCallback, useRef, useState } from 'react';
import { Editor, TLRecord, Tldraw, createTLStore, defaultShapeUtils } from 'tldraw';
import 'tldraw/tldraw.css';
import { createClient } from '@/lib/supabase/client';

type CursorRemoto = {
  userId: string;
  nombre: string;
  x: number; 
  y: number;
  color: string;
};

const COLORES = ['#f97316', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#06b6d4'];

export function colorDeUsuario(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = id.charCodeAt(i) + ((h << 5) - h);
  return COLORES[Math.abs(h) % COLORES.length];
}

type Props = { salaId: string; userId: string; nombreUsuario: string };

export default function Whiteboard({ salaId, userId, nombreUsuario }: Props) {
  const [store] = useState(() => createTLStore({ shapeUtils: defaultShapeUtils }));
  const editorRef = useRef<Editor | null>(null);
  const canalRef = useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const cargandoSnapshotRef = useRef(false);
  const [cursoresRemotos, setCursoresRemotos] = useState<Map<string, CursorRemoto>>(new Map());
  const [, forzarRender] = useState(0); // se incrementa al mover la cámara
  const colorMio = colorDeUsuario(userId);

  function paginaApantalla(px: number, py: number) {
    if (!editorRef.current) return { x: 0, y: 0 };
    const { x, y, z } = editorRef.current.getCamera();
    return { x: (px + x) * z, y: (py + y) * z };
  }

  const onMount = useCallback(
    (editor: Editor) => {
      editorRef.current = editor;
      const supabase = createClient();

      const canal = supabase.channel(`pizarra-${salaId}`, {
        config: { broadcast: { self: false } },
      });
      canalRef.current = canal;

      // 1. Emitir cambios propios del canvas
      const pararEscucha = editor.store.listen(
        ({ changes, source }) => {
          if (source !== 'user' || cargandoSnapshotRef.current) return;

          const added = Object.values(changes.added) as TLRecord[];
          const updated = Object.values(changes.updated).map(([, next]) => next as TLRecord);
          const removed = Object.keys(changes.removed);

          if (!added.length && !updated.length && !removed.length) return;

          canal.send({
            type: 'broadcast',
            event: 'cambio',
            payload: { added, updated, removed, userId },
          });
        },
        { scope: 'document' }
      );

      // 2. Aplicar cambios remotos
      canal.on('broadcast', { event: 'cambio' }, ({ payload }: any) => {
        if (payload.userId === userId) return;
        editor.store.mergeRemoteChanges(() => {
          if (payload.added?.length)   editor.store.put(payload.added);
          if (payload.updated?.length) editor.store.put(payload.updated);
          if (payload.removed?.length) editor.store.remove(payload.removed);
        });
      });

      // 3. Cursores remotos
      canal.on('broadcast', { event: 'cursor' }, ({ payload }: any) => {
        if (payload.userId === userId) return;
        setCursoresRemotos((prev) => new Map(prev).set(payload.userId, payload));
      });

      canal.on('broadcast', { event: 'salida' }, ({ payload }: any) => {
        setCursoresRemotos((prev) => {
          const next = new Map(prev);
          next.delete(payload.userId);
          return next;
        });
      });

      // 4. Snapshot: quien entra pide el estado actual a quienes ya están
      canal.on('broadcast', { event: 'solicitar_snapshot' }, ({ payload }: any) => {
        if (payload.userId === userId) return;
        canal.send({
          type: 'broadcast',
          event: 'snapshot',
          payload: { snapshot: editor.getSnapshot(), paraUsuario: payload.userId },
        });
      });

      canal.on('broadcast', { event: 'snapshot' }, ({ payload }: any) => {
        if (payload.paraUsuario !== userId) return;
        cargandoSnapshotRef.current = true;
        editor.loadSnapshot(payload.snapshot);
        cargandoSnapshotRef.current = false;
      });

      // 5. Reposicionar cursores al mover/hacer zoom en la cámara
      const pararCamara = editor.store.listen(
        () => forzarRender((n) => n + 1),
        { scope: 'session' }
      );

      canal.subscribe((status: string) => {
        if (status === 'SUBSCRIBED') {
          canal.send({
            type: 'broadcast',
            event: 'solicitar_snapshot',
            payload: { userId },
          });
        }
      });

      return () => {
        pararEscucha();
        pararCamara();
        canal.send({ type: 'broadcast', event: 'salida', payload: { userId } });
        supabase.removeChannel(canal);
      };
    },
    [salaId, userId]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const editor = editorRef.current;
      const canal = canalRef.current;
      if (!editor || !canal) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const { x, y, z } = editor.getCamera();
      const pageX = (e.clientX - rect.left) / z - x;
      const pageY = (e.clientY - rect.top) / z - y;

      canal.send({
        type: 'broadcast',
        event: 'cursor',
        payload: { userId, nombre: nombreUsuario, x: pageX, y: pageY, color: colorMio },
      });
    },
    [userId, nombreUsuario, colorMio]
  );

  const onPointerLeave = useCallback(() => {
    canalRef.current?.send({
      type: 'broadcast',
      event: 'salida',
      payload: { userId },
    });
  }, [userId]);

  return (
    <div
      className="relative w-full h-full"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <Tldraw store={store} onMount={onMount} />

      {/* Cursores de otros participantes (en coordenadas de pantalla) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: 300 }}>
        {editorRef.current &&
          Array.from(cursoresRemotos.values()).map((cursor) => {
            const { x, y } = paginaApantalla(cursor.x, cursor.y);
            return (
              <div
                key={cursor.userId}
                className="absolute flex flex-col items-start"
                style={{ left: x, top: y, transform: 'translate(2px, 2px)' }}
              >
                <svg width="14" height="18" viewBox="0 0 14 18">
                  <path
                    d="M0 0 L0 14 L3.5 10.5 L7 18 L9 17 L5.5 9.5 L10.5 9.5 Z"
                    fill={cursor.color}
                    stroke="white"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </svg>
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white leading-none mt-0.5 whitespace-nowrap"
                  style={{ backgroundColor: cursor.color }}
                >
                  {cursor.nombre}
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
}