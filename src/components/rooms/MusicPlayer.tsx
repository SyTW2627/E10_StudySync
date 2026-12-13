'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, Search, SkipBack, SkipForward, Volume2, X } from 'lucide-react';
import { formatearDuracion, type Cancion } from '@/lib/musica/jamendo';

// Reproductor personal: cada usuario escucha su propia música (no se sincroniza con la sala).
// Busca a través de /api/musica/buscar, que consulta Jamendo desde el servidor.

type RespuestaBusqueda = { canciones?: Cancion[]; error?: string };

export default function ReproductorMusica() {
  const [canciones, setCanciones] = useState<Cancion[]>([]);
  // La canción que suena se guarda aparte de la lista: buscar otra cosa no la corta
  const [actual, setActual] = useState<Cancion | null>(null);
  const [sonando, setSonando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [tiempo, setTiempo] = useState({ actual: 0, total: 0 });
  const [volumen, setVolumen] = useState(0.7);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const peticionRef = useRef<AbortController | null>(null);

  const indice = actual ? canciones.findIndex((c) => c.id === actual.id) : -1;

  const buscar = useCallback(async (q: string) => {
    peticionRef.current?.abort();
    const controlador = new AbortController();
    peticionRef.current = controlador;
    setCargando(true);
    setError(null);

    try {
      const url = q ? `/api/musica/buscar?q=${encodeURIComponent(q)}` : '/api/musica/buscar';
      const res = await fetch(url, { signal: controlador.signal });
      const cuerpo = (await res.json().catch(() => ({}))) as RespuestaBusqueda;
      if (!res.ok) {
        setError(cuerpo.error ?? 'No se pudo buscar música');
        return;
      }
      const lista = cuerpo.canciones ?? [];
      setCanciones(lista);
      if (lista.length === 0) setError('No hay resultados para esa búsqueda');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError('No se pudo conectar con el servicio de música');
    } finally {
      if (peticionRef.current === controlador) setCargando(false);
    }
  }, []);

  // Al abrir la sala se cargan sugerencias lo-fi para poder darle al play directamente
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial de datos externos
    buscar('');
    return () => peticionRef.current?.abort();
  }, [buscar]);

  // Al cambiar de canción, empieza a sonar
  const idActual = actual?.id;
  useEffect(() => {
    if (!idActual) return;
    audioRef.current?.play()?.catch(() => {
      // El navegador puede bloquear la reproducción; el usuario puede darle al play
    });
  }, [idActual]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volumen;
  }, [volumen]);

  const reproducir = (i: number) => {
    const cancion = canciones[i];
    if (!cancion) return;
    if (cancion.id === actual?.id) {
      alternarPlay();
      return;
    }
    setTiempo({ actual: 0, total: cancion.duracion });
    setActual(cancion);
  };

  const alternarPlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!actual) {
      reproducir(0);
      return;
    }
    if (audio.paused) {
      audio.play()?.catch(() => setError('No se pudo reproducir la canción'));
    } else {
      audio.pause();
    }
  };

  const siguiente = () => {
    if (canciones.length === 0) return;
    reproducir((indice + 1) % canciones.length); // si la actual no está en la lista, empieza por la 1.ª
  };

  const anterior = () => {
    if (canciones.length === 0) return;
    // Como en cualquier reproductor: si ya lleva unos segundos, vuelve al principio
    if (actual && audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    reproducir(indice <= 0 ? canciones.length - 1 : indice - 1);
  };

  const enviarBusqueda = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    buscar(texto.trim());
  };

  const total = tiempo.total || actual?.duracion || 0;

  return (
    <div className="bg-[#152036] rounded-2xl border border-slate-700/70 shrink-0 flex flex-col overflow-hidden">
      {/* Barra del reproductor */}
      <div className="p-3 flex items-center gap-3">
        <div className="relative w-10 h-10 bg-indigo-400/90 rounded-xl flex items-center justify-center text-slate-950 shrink-0 overflow-hidden">
          {actual?.portada ? (
            <Image src={actual.portada} alt="" fill sizes="40px" unoptimized className="object-cover" />
          ) : (
            <Music className="w-5 h-5" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-white truncate" data-testid="musica-titulo">
            {actual ? actual.titulo : 'Música para estudiar'}
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            {actual ? actual.artista : cargando ? 'Cargando...' : 'Elige una canción'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-slate-300">
          <button
            type="button"
            onClick={anterior}
            disabled={canciones.length === 0}
            aria-label="Canción anterior"
            className="hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={alternarPlay}
            disabled={canciones.length === 0 && !actual}
            aria-label={sonando ? 'Pausar' : 'Reproducir'}
            className="w-7 h-7 rounded-full bg-slate-200 text-slate-900 flex items-center justify-center hover:bg-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {sonando ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          </button>
          <button
            type="button"
            onClick={siguiente}
            disabled={canciones.length === 0}
            aria-label="Canción siguiente"
            className="hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPanelAbierto((v) => !v)}
            aria-label={panelAbierto ? 'Cerrar búsqueda de música' : 'Buscar música'}
            aria-expanded={panelAbierto}
            className="ml-1 p-1 rounded-lg hover:bg-slate-700/60 hover:text-white cursor-pointer"
          >
            {panelAbierto ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Progreso: solo con una canción elegida */}
      {actual && (
        <div className="px-3 pb-3 flex items-center gap-2 text-[10px] text-slate-400 tabular-nums">
          <span>{formatearDuracion(tiempo.actual)}</span>
          <input
            type="range"
            min={0}
            max={total || 1}
            step={1}
            value={Math.min(tiempo.actual, total || 1)}
            onChange={(e) => {
              const segundos = Number(e.target.value);
              if (audioRef.current) audioRef.current.currentTime = segundos;
              setTiempo((t) => ({ ...t, actual: segundos }));
            }}
            aria-label="Progreso de la canción"
            className="flex-1 h-1 accent-purple-300 cursor-pointer"
          />
          <span>{formatearDuracion(total)}</span>
        </div>
      )}

      {/* Panel de búsqueda */}
      {panelAbierto && (
        <div className="border-t border-slate-700/70 p-3 flex flex-col gap-2">
          <form onSubmit={enviarBusqueda} className="flex items-center gap-2" role="search">
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={100}
              placeholder="Busca canciones, artistas o géneros..."
              aria-label="Buscar música"
              className="flex-1 bg-slate-900/90 border border-slate-700 rounded-xl py-1.5 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400"
            />
            <button
              type="submit"
              disabled={cargando}
              className="px-3 py-1.5 bg-purple-300 hover:bg-purple-200 rounded-xl text-xs font-bold text-slate-950 cursor-pointer disabled:opacity-50"
            >
              {cargando ? '...' : 'Buscar'}
            </button>
          </form>

          <label className="flex items-center gap-2 text-slate-400">
            <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="sr-only">Volumen</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volumen}
              onChange={(e) => setVolumen(Number(e.target.value))}
              className="flex-1 h-1 accent-purple-300 cursor-pointer"
            />
          </label>

          {error && (
            <p role="alert" className="text-[11px] text-red-300">
              {error}
            </p>
          )}

          <ul className="max-h-48 overflow-y-auto flex flex-col gap-1" aria-label="Resultados de música">
            {canciones.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => reproducir(i)}
                  aria-current={i === indice ? 'true' : undefined}
                  className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer transition-colors ${
                    i === indice ? 'bg-purple-300/20' : 'hover:bg-slate-700/50'
                  }`}
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs text-white truncate">{c.titulo}</span>
                    <span className="block text-[11px] text-slate-400 truncate">{c.artista}</span>
                  </span>
                  <span className="text-[10px] text-slate-500 tabular-nums">{formatearDuracion(c.duracion)}</span>
                </button>
              </li>
            ))}
          </ul>

          <p className="text-[10px] text-slate-500">
            Música con licencia Creative Commons de{' '}
            <a
              href={actual?.enlace ?? 'https://www.jamendo.com'}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-slate-300"
            >
              Jamendo
            </a>
          </p>
        </div>
      )}

      {/* El audio no se ve: lo manejan los controles de arriba */}
      <audio
        ref={audioRef}
        src={actual?.audio}
        preload="none"
        onPlay={() => setSonando(true)}
        onPause={() => setSonando(false)}
        onEnded={siguiente}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          setTiempo({ actual: a.currentTime, total: Number.isFinite(a.duration) ? a.duration : 0 });
        }}
        onError={() => {
          if (actual) setError('No se pudo cargar la canción');
        }}
      />
    </div>
  );
}
