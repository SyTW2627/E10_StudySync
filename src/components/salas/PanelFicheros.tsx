'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  ATRIBUTO_ACCEPT_FICHEROS,
  MAX_TAMANO_MB,
  formatearTamano,
  obtenerExtension,
} from '@/lib/ficheros/validaciones';
import {
  eliminarFicheroSala,
  listarFicherosSala,
  obtenerUrlDescargaFichero,
  subirFicheroSala,
  type FicheroSala,
} from '@/lib/ficheros/ficheros-service';

type Props = {
  salaId: string;
  usuarioActualId: string;
  esAdmin: boolean;
  ficherosIniciales?: FicheroSala[];
  onFicherosChange?: (ficheros: FicheroSala[]) => void;
};

function metaVisual(nombre: string, mime: string) {
  const ext = obtenerExtension(nombre);
  if (ext === '.pdf' || mime === 'application/pdf') {
    return { Icono: FileText, etiqueta: 'PDF' };
  }
  if (ext === '.png' || mime === 'image/png') {
    return { Icono: FileImage, etiqueta: 'PNG' };
  }
  if (ext === '.docx') {
    return { Icono: FileSpreadsheet, etiqueta: 'DOCX' };
  }
  if (ext === '.pptx') {
    return { Icono: Presentation, etiqueta: 'PPTX' };
  }
  return { Icono: FileText, etiqueta: ext.replace('.', '').toUpperCase() || 'ARCHIVO' };
}

export default function PanelFicheros({
  salaId,
  usuarioActualId,
  esAdmin,
  ficherosIniciales = [],
  onFicherosChange,
}: Props) {
  const [ficheros, setFicheros] = useState<FicheroSala[]>(ficherosIniciales);
  const [subiendo, setSubiendo] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [descargandoId, setDescargandoId] = useState<string | null>(null);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const onFicherosChangeRef = useRef(onFicherosChange);
  // La lista más reciente: una subida termina después de que la lista haya podido cambiar
  // (otro participante sube o borra algo) y no debe pisar esos cambios
  const ficherosRef = useRef<FicheroSala[]>(ficherosIniciales);

  useEffect(() => {
    onFicherosChangeRef.current = onFicherosChange;
  }, [onFicherosChange]);

  const tamanoTotal = useMemo(
    () => ficheros.reduce((acc, f) => acc + (f.tamano || 0), 0),
    [ficheros]
  );

  const actualizarLista = useCallback((siguiente: FicheroSala[]) => {
    ficherosRef.current = siguiente;
    setFicheros(siguiente);
    onFicherosChangeRef.current?.(siguiente);
  }, []);

  const recargarFicheros = useCallback(async () => {
    const supabase = createClient();
    const res = await listarFicherosSala(supabase, salaId);
    if (res.data) {
      actualizarLista(res.data);
    }
  }, [salaId, actualizarLista]);

  useEffect(() => {
    onFicherosChangeRef.current?.(ficherosIniciales);
  }, [ficherosIniciales]);

  useEffect(() => {
    const supabase = createClient();
    let activo = true;
    let canal: ReturnType<typeof supabase.channel> | null = null;

    const conectarRealtime = async () => {
      const { data } = await supabase.auth.getSession();
      if (!activo) return;

      if (data.session?.access_token) {
        supabase.realtime.setAuth(data.session.access_token);
      }

      canal = supabase
        .channel(`ficheros-${salaId}-${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'ficheros',
            filter: `sala_id=eq.${salaId}`,
          },
          () => {
            if (activo) recargarFicheros();
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && activo) {
            recargarFicheros();
          }
        });
    };

    conectarRealtime();

    return () => {
      activo = false;
      if (canal) {
        supabase.removeChannel(canal);
      }
    };
  }, [salaId, recargarFicheros]);

  const procesarArchivo = async (file: File | undefined | null) => {
    if (!file || subiendo) return;

    setError(null);
    setSubiendo(true);

    try {
      const supabase = createClient();
      const res = await subirFicheroSala(supabase, {
        salaId,
        usuarioId: usuarioActualId,
        file,
      });

      if (res.error) {
        setError(res.error);
        return;
      }

      if (res.data) {
        const actuales = ficherosRef.current;
        const yaExiste = actuales.some((f) => f.id === res.data!.id);
        if (!yaExiste) {
          actualizarLista([res.data, ...actuales]);
        }
      }
    } finally {
      setSubiendo(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const manejarDescarga = async (fichero: FicheroSala) => {
    if (descargandoId) return;
    setError(null);
    setDescargandoId(fichero.id);

    try {
      const supabase = createClient();
      const res = await obtenerUrlDescargaFichero(supabase, fichero.url, fichero.nombre);
      if (res.error || !res.url) {
        setError(res.error ?? 'No se pudo descargar el archivo.');
        return;
      }

      const enlace = document.createElement('a');
      enlace.href = res.url;
      enlace.download = fichero.nombre;
      enlace.rel = 'noopener noreferrer';
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
    } finally {
      setDescargandoId(null);
    }
  };

  const manejarEliminacion = async (fichero: FicheroSala) => {
    if (eliminandoId) return;
    setError(null);
    setEliminandoId(fichero.id);

    try {
      const supabase = createClient();
      const res = await eliminarFicheroSala(supabase, fichero);
      if (res.error) {
        setError(`No se pudo eliminar: ${res.error}`);
        return;
      }

      actualizarLista(ficherosRef.current.filter((f) => f.id !== fichero.id));
    } finally {
      setEliminandoId(null);
    }
  };

  const textoContador = `${ficheros.length} ${ficheros.length === 1 ? 'archivo' : 'archivos'} · ${formatearTamano(tamanoTotal)}`;

  return (
    <section
      aria-label="Archivos de la sesión"
      onDragOver={(e) => {
        e.preventDefault();
        setArrastrando(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setArrastrando(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrando(false);
        procesarArchivo(e.dataTransfer.files?.[0]);
      }}
      className="shrink-0 flex flex-col gap-2.5"
    >
      {/* Cabecera */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-sm font-bold text-foreground">Archivos de la sesión</h2>
          <span className="text-xs font-medium text-muted-foreground truncate">
            {textoContador}
          </span>
        </div>

        {ficheros.length > 0 && (
          <button
            type="button"
            onClick={() => setMostrarTodos(true)}
            className="text-xs font-bold text-purple-500 hover:text-purple-400 transition-colors cursor-pointer shrink-0"
          >
            Ver todo
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 font-medium flex items-center justify-between gap-2"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Cerrar aviso"
            className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tira horizontal de tarjetas */}
      <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
        {ficheros.map((fichero) => {
          const { Icono, etiqueta } = metaVisual(fichero.nombre, fichero.tipo_mime);
          const puedeEliminar = esAdmin || fichero.subido_por === usuarioActualId;
          const descargando = descargandoId === fichero.id;
          const eliminando = eliminandoId === fichero.id;

          return (
            <div
              key={fichero.id}
              className="group relative w-40 shrink-0 rounded-2xl bg-card border border-border hover:border-purple-500/50 hover:shadow-sm transition-all"
            >
              <button
                type="button"
                onClick={() => manejarDescarga(fichero)}
                disabled={descargando || eliminando}
                title={`Descargar ${fichero.nombre} (subido por @${fichero.autor_nombre})`}
                className="w-full h-full p-3.5 flex flex-col justify-between text-left gap-3 cursor-pointer disabled:opacity-60"
              >
                <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
                  {descargando ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Icono className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0 w-full">
                  <p className="text-xs font-bold text-foreground truncate group-hover:text-purple-400">
                    {fichero.nombre}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {etiqueta} · {formatearTamano(fichero.tamano)}
                  </p>
                </div>
              </button>

              {puedeEliminar && (
                <button
                  type="button"
                  onClick={() => manejarEliminacion(fichero)}
                  disabled={eliminando || descargando}
                  aria-label={`Eliminar ${fichero.nombre}`}
                  title="Eliminar archivo"
                  className="absolute top-2.5 right-2.5 p-1 rounded-lg text-muted-foreground opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-400 hover:bg-red-500/20 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {eliminando ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          );
        })}

        {/* Tarjeta "Subir archivo" */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={subiendo}
          title={`Formatos: PDF, PNG, DOCX, PPTX · Máx. ${MAX_TAMANO_MB} MB`}
          className={`w-40 min-h-[104px] shrink-0 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 p-3 transition-colors cursor-pointer disabled:opacity-60 ${
            arrastrando
              ? 'border-purple-500 bg-purple-500/20'
              : 'border-purple-500/40 bg-purple-500/5 hover:bg-purple-500/10 hover:border-purple-500/70'
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center">
            {subiendo ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
          </div>
          <span className="text-xs font-bold text-purple-400">
            {subiendo ? 'Subiendo...' : 'Subir archivo'}
          </span>
        </button>

        <input
          ref={inputRef}
          type="file"
          accept={ATRIBUTO_ACCEPT_FICHEROS}
          aria-label="Seleccionar archivo para subir"
          className="hidden"
          onChange={(e) => procesarArchivo(e.target.files?.[0])}
        />
      </div>

      {/* Modal "Ver todo" */}
      {mostrarTodos && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Todos los archivos de la sesión"
          className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-card rounded-2xl shadow-xl border border-border w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-foreground">Archivos de la sesión</h3>
              <button
                type="button"
                onClick={() => setMostrarTodos(false)}
                aria-label="Cerrar listado completo"
                className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {ficheros.map((fichero) => {
                const { Icono, etiqueta } = metaVisual(fichero.nombre, fichero.tipo_mime);
                const puedeEliminar = esAdmin || fichero.subido_por === usuarioActualId;
                const descargando = descargandoId === fichero.id;
                const eliminando = eliminandoId === fichero.id;

                return (
                  <div
                    key={fichero.id}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-border hover:border-purple-500/40 hover:bg-purple-500/5 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => manejarDescarga(fichero)}
                      disabled={descargando || eliminando}
                      className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer disabled:opacity-60"
                    >
                      <div className="w-9 h-9 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                        {descargando ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Icono className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">
                          {fichero.nombre}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {etiqueta} · {formatearTamano(fichero.tamano)} · @{fichero.autor_nombre}
                        </p>
                      </div>
                      <Download className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>

                    {puedeEliminar && (
                      <button
                        type="button"
                        onClick={() => manejarEliminacion(fichero)}
                        disabled={eliminando || descargando}
                        aria-label={`Eliminar ${fichero.nombre} del listado`}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/20 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        {eliminando ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}