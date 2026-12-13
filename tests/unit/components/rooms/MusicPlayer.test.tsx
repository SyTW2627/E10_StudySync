import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cancion } from '@/lib/musica/jamendo';

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} data-testid="portada" />,
}));

import ReproductorMusica from '@/components/salas/ReproductorMusica';

const cancion = (n: number, over: Partial<Cancion> = {}): Cancion => ({
  id: `c${n}`,
  titulo: `Canción ${n}`,
  artista: `Artista ${n}`,
  duracion: 120 + n,
  portada: null,
  audio: `https://audio/${n}.mp3`,
  enlace: `https://jamendo.com/track/${n}`,
  ...over,
});

const LISTA = [cancion(1, { portada: 'https://img/1.jpg' }), cancion(2), cancion(3)];

const respuesta = (cuerpo: unknown, ok = true) =>
  ({ ok, json: async () => cuerpo }) as unknown as Response;

const mockFetch = vi.fn();
const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();

const audio = () => document.querySelector('audio') as HTMLAudioElement;
const ponerPausado = (valor: boolean) => Object.defineProperty(audio(), 'paused', { value: valor, configurable: true });
const titulo = () => screen.getByTestId('musica-titulo').textContent;

async function renderCargado(lista: Cancion[] = LISTA) {
  mockFetch.mockResolvedValueOnce(respuesta({ canciones: lista }));
  render(<ReproductorMusica />);
  await waitFor(() => expect(screen.queryByText('Cargando...')).toBeNull());
}

async function abrirPanel(u: ReturnType<typeof userEvent.setup>) {
  await u.click(screen.getByRole('button', { name: 'Buscar música' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ReproductorMusica', () => {
  it('al montar carga sugerencias y queda listo para reproducir', async () => {
    await renderCargado();
    expect(mockFetch).toHaveBeenCalledWith('/api/musica/buscar', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(titulo()).toBe('Música para estudiar');
    expect(screen.getByText('Elige una canción')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Reproducir' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('el play sin canción elegida empieza por la primera y refleja play/pausa del audio', async () => {
    const u = userEvent.setup();
    await renderCargado();

    await u.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(titulo()).toBe('Canción 1');
    expect(screen.getByTestId('portada').getAttribute('src')).toBe('https://img/1.jpg');
    expect(audio().getAttribute('src')).toBe('https://audio/1.mp3');
    expect(play).toHaveBeenCalled();

    fireEvent.play(audio());
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy();

    ponerPausado(false);
    await u.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(pause).toHaveBeenCalled();
    fireEvent.pause(audio());
    expect(screen.getByRole('button', { name: 'Reproducir' })).toBeTruthy();

    play.mockClear();
    ponerPausado(true);
    await u.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('siguiente y anterior recorren la lista dando la vuelta', async () => {
    const u = userEvent.setup();
    await renderCargado();
    const sig = screen.getByRole('button', { name: 'Canción siguiente' });
    const ant = screen.getByRole('button', { name: 'Canción anterior' });

    await u.click(sig); // sin canción: la primera
    expect(titulo()).toBe('Canción 1');
    await u.click(sig);
    expect(titulo()).toBe('Canción 2');
    await u.click(ant);
    expect(titulo()).toBe('Canción 1');
    await u.click(ant); // de la primera a la última
    expect(titulo()).toBe('Canción 3');
    await u.click(sig); // de la última a la primera
    expect(titulo()).toBe('Canción 1');
  });

  it('anterior sin canción elegida va a la última', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await u.click(screen.getByRole('button', { name: 'Canción anterior' }));
    expect(titulo()).toBe('Canción 3');
  });

  it('anterior con más de 3 segundos reproducidos vuelve al principio de la misma canción', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await u.click(screen.getByRole('button', { name: 'Canción siguiente' }));
    audio().currentTime = 10;
    await u.click(screen.getByRole('button', { name: 'Canción anterior' }));
    expect(titulo()).toBe('Canción 1');
    expect(audio().currentTime).toBe(0);
  });

  it('al acabar una canción pasa a la siguiente', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await u.click(screen.getByRole('button', { name: 'Reproducir' }));
    fireEvent.ended(audio());
    expect(titulo()).toBe('Canción 2');
  });

  it('muestra el progreso y permite moverse por la canción', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await u.click(screen.getByRole('button', { name: 'Reproducir' }));
    expect(screen.getByText('2:01')).toBeTruthy(); // duración de Jamendo mientras carga

    Object.defineProperty(audio(), 'duration', { value: 200, configurable: true });
    audio().currentTime = 65;
    fireEvent.timeUpdate(audio());
    expect(screen.getByText('1:05')).toBeTruthy();
    expect(screen.getByText('3:20')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Progreso de la canción'), { target: { value: '30' } });
    expect(audio().currentTime).toBe(30);
    expect(screen.getByText('0:30')).toBeTruthy();

    // Duración desconocida (streaming): se usa la de Jamendo
    Object.defineProperty(audio(), 'duration', { value: Infinity, configurable: true });
    fireEvent.timeUpdate(audio());
    expect(screen.getByText('2:01')).toBeTruthy();
  });

  it('busca, muestra resultados y elegir uno lo reproduce; elegir el mismo alterna pausa', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await abrirPanel(u);
    expect(screen.getByRole('button', { name: 'Cerrar búsqueda de música' }).getAttribute('aria-expanded')).toBe('true');

    mockFetch.mockResolvedValueOnce(respuesta({ canciones: [cancion(7), cancion(8)] }));
    await u.type(screen.getByRole('searchbox', { name: 'Buscar música' }), '  piano jazz {Enter}');
    expect(mockFetch).toHaveBeenLastCalledWith('/api/musica/buscar?q=piano%20jazz', expect.anything());
    await screen.findByText('Canción 8');

    await u.click(screen.getByRole('button', { name: /Canción 8/ }));
    expect(titulo()).toBe('Canción 8');
    expect(screen.getByRole('button', { name: /Canción 8/ }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('link', { name: 'Jamendo' }).getAttribute('href')).toBe('https://jamendo.com/track/8');

    ponerPausado(false);
    await u.click(screen.getByRole('button', { name: /Canción 8/ }));
    expect(pause).toHaveBeenCalled();

    await u.click(screen.getByRole('button', { name: 'Cerrar búsqueda de música' }));
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('buscar otra cosa no corta la canción que suena', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await u.click(screen.getByRole('button', { name: 'Reproducir' }));
    await abrirPanel(u);

    mockFetch.mockResolvedValueOnce(respuesta({ canciones: [cancion(9)] }));
    await u.type(screen.getByRole('searchbox'), 'rock{Enter}');
    await screen.findByText('Canción 9');
    expect(titulo()).toBe('Canción 1');
    expect(audio().getAttribute('src')).toBe('https://audio/1.mp3');

    // La actual ya no está en la lista: "siguiente" empieza por la primera de la nueva
    await u.click(screen.getByRole('button', { name: 'Canción siguiente' }));
    expect(titulo()).toBe('Canción 9');
  });

  it('muestra el error de la API y el aviso de búsqueda sin resultados', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await abrirPanel(u);

    mockFetch.mockResolvedValueOnce(respuesta({ error: 'La búsqueda de música no está configurada' }, false));
    await u.type(screen.getByRole('searchbox'), 'x{Enter}');
    expect((await screen.findByRole('alert')).textContent).toBe('La búsqueda de música no está configurada');

    mockFetch.mockResolvedValueOnce({ ok: false, json: async () => { throw new Error('no json'); } });
    await u.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('No se pudo buscar música'));

    mockFetch.mockResolvedValueOnce(respuesta({}));
    await u.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('No hay resultados para esa búsqueda'));
    expect((screen.getByRole('button', { name: 'Reproducir' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('si falla la conexión avisa; una búsqueda cancelada no muestra error', async () => {
    const u = userEvent.setup();
    await renderCargado();
    await abrirPanel(u);

    mockFetch.mockRejectedValueOnce(new TypeError('fetch failed'));
    await u.click(screen.getByRole('button', { name: 'Buscar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('No se pudo conectar con el servicio de música');

    // Una búsqueda lenta se cancela al lanzar otra
    let rechazar: (e: unknown) => void = () => {};
    mockFetch.mockReturnValueOnce(new Promise((_, r) => { rechazar = r; }));
    await u.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(screen.getByRole('button', { name: '...' })).toBeTruthy();
    mockFetch.mockResolvedValueOnce(respuesta({ canciones: [cancion(5)] }));
    fireEvent.submit(screen.getByRole('search'));
    await act(async () => rechazar(new DOMException('cancelada', 'AbortError')));
    await screen.findByText('Canción 5');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ajusta el volumen del audio', async () => {
    const u = userEvent.setup();
    await renderCargado();
    expect(audio().volume).toBe(0.7);
    await abrirPanel(u);
    fireEvent.change(screen.getByLabelText('Volumen'), { target: { value: '0.2' } });
    expect(audio().volume).toBe(0.2);
  });

  it('avisa si una canción no carga o el navegador bloquea el play', async () => {
    const u = userEvent.setup();
    await renderCargado();
    fireEvent.error(audio()); // sin canción elegida: se ignora
    await abrirPanel(u);
    expect(screen.queryByRole('alert')).toBeNull();

    play.mockImplementationOnce(() => Promise.reject(new Error('autoplay'))); // cambio de canción: se ignora
    await u.click(screen.getByRole('button', { name: /Canción 1/ }));
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.error(audio());
    expect(screen.getByRole('alert').textContent).toBe('No se pudo cargar la canción');

    play.mockImplementationOnce(() => Promise.reject(new Error('bloqueado')));
    ponerPausado(true);
    await u.click(screen.getByRole('button', { name: 'Reproducir' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('No se pudo reproducir la canción'));
  });

  it('cancela la petición pendiente al desmontar', async () => {
    mockFetch.mockReturnValueOnce(new Promise(() => {}));
    const { unmount } = render(<ReproductorMusica />);
    const señal = mockFetch.mock.calls[0][1].signal as AbortSignal;
    expect(señal.aborted).toBe(false);
    unmount();
    expect(señal.aborted).toBe(true);
  });
});
