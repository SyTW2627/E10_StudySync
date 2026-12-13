import { describe, expect, it, vi } from 'vitest';
import {
  ETIQUETA_POR_DEFECTO,
  ErrorJamendo,
  RESULTADOS_POR_BUSQUEDA,
  busquedaSchema,
  buscarCanciones,
  construirUrlBusqueda,
  formatearDuracion,
  normalizarCancion,
} from '@/lib/musica/jamendo';

const cancionJamendo = {
  id: '1234',
  name: 'Lluvia',
  artist_name: 'Lofi Girl',
  duration: 185,
  image: 'https://img/1.jpg',
  album_image: 'https://img/album.jpg',
  audio: 'https://audio/1.mp3',
  shareurl: 'https://jamendo.com/track/1234',
};

const respuesta = (cuerpo: unknown, init: { ok?: boolean; status?: number } = {}) =>
  ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => cuerpo,
  }) as unknown as Response;

const exito = (results: unknown[]) => ({ headers: { status: 'success' }, results });

describe('busquedaSchema', () => {
  it('recorta el texto y convierte el vacío en undefined', () => {
    expect(busquedaSchema.parse({ q: '  jazz  ' }).q).toBe('jazz');
    expect(busquedaSchema.parse({ q: '   ' }).q).toBeUndefined();
    expect(busquedaSchema.parse({}).q).toBeUndefined();
  });
  it('rechaza búsquedas de más de 100 caracteres', () => {
    const r = busquedaSchema.safeParse({ q: 'a'.repeat(101) });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0].message).toMatch(/100/);
  });
});

describe('construirUrlBusqueda', () => {
  it('con texto busca por relevancia', () => {
    const url = new URL(construirUrlBusqueda('clave', 'piano'));
    expect(url.origin + url.pathname).toBe('https://api.jamendo.com/v3.0/tracks/');
    expect(url.searchParams.get('client_id')).toBe('clave');
    expect(url.searchParams.get('search')).toBe('piano');
    expect(url.searchParams.get('order')).toBe('relevance');
    expect(url.searchParams.get('limit')).toBe(String(RESULTADOS_POR_BUSQUEDA));
    expect(url.searchParams.get('tags')).toBeNull();
  });
  it('sin texto propone la etiqueta por defecto, ordenada por popularidad', () => {
    const url = new URL(construirUrlBusqueda('clave'));
    expect(url.searchParams.get('tags')).toBe(ETIQUETA_POR_DEFECTO);
    expect(url.searchParams.get('order')).toBe('popularity_total');
    expect(url.searchParams.get('search')).toBeNull();
  });
});

describe('normalizarCancion', () => {
  it('convierte los campos de Jamendo a los de la app', () => {
    expect(normalizarCancion(cancionJamendo)).toEqual({
      id: '1234',
      titulo: 'Lluvia',
      artista: 'Lofi Girl',
      duracion: 185,
      portada: 'https://img/1.jpg',
      audio: 'https://audio/1.mp3',
      enlace: 'https://jamendo.com/track/1234',
    });
  });
  it('acepta id numérico y duración en texto', () => {
    expect(normalizarCancion({ ...cancionJamendo, id: 7, duration: '60' })).toMatchObject({ id: '7', duracion: 60 });
  });
  it('usa la portada del álbum si no hay imagen, y null si no hay ninguna', () => {
    expect(normalizarCancion({ ...cancionJamendo, image: '' })?.portada).toBe('https://img/album.jpg');
    const sinExtras: Record<string, unknown> = { ...cancionJamendo };
    delete sinExtras.image;
    delete sinExtras.album_image;
    delete sinExtras.shareurl;
    expect(normalizarCancion(sinExtras)).toMatchObject({ portada: null, enlace: null });
  });
  it('duración no válida -> 0', () => {
    expect(normalizarCancion({ ...cancionJamendo, duration: 'mucho' })?.duracion).toBe(0);
  });
  it('descarta canciones sin audio o mal formadas', () => {
    expect(normalizarCancion({ ...cancionJamendo, audio: '' })).toBeNull();
    expect(normalizarCancion({ ...cancionJamendo, name: undefined })).toBeNull();
    expect(normalizarCancion(null)).toBeNull();
  });
});

describe('buscarCanciones', () => {
  it('devuelve solo las canciones reproducibles y cachea la petición 1 hora', async () => {
    const fetcher = vi.fn(async () => respuesta(exito([cancionJamendo, { ...cancionJamendo, audio: '' }])));
    const canciones = await buscarCanciones('clave', 'lluvia', fetcher as unknown as typeof fetch);
    expect(canciones).toHaveLength(1);
    expect(canciones[0].titulo).toBe('Lluvia');
    expect(fetcher).toHaveBeenCalledWith(construirUrlBusqueda('clave', 'lluvia'), { next: { revalidate: 3600 } });
  });

  it('error de red -> ErrorJamendo', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(buscarCanciones('clave', undefined, fetcher as unknown as typeof fetch)).rejects.toThrow(
      'No se pudo conectar con Jamendo'
    );
  });

  it('respuesta HTTP de error -> ErrorJamendo con el código', async () => {
    const fetcher = vi.fn(async () => respuesta({}, { ok: false, status: 500 }));
    await expect(buscarCanciones('clave', 'x', fetcher as unknown as typeof fetch)).rejects.toThrow('500');
  });

  it('cuerpo que no es JSON o no tiene la forma esperada -> ErrorJamendo', async () => {
    const noJson = vi.fn(async () =>
      ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }) as unknown as Response
    );
    await expect(buscarCanciones('c', 'x', noJson as unknown as typeof fetch)).rejects.toBeInstanceOf(ErrorJamendo);

    const raro = vi.fn(async () => respuesta({ hola: 1 }));
    await expect(buscarCanciones('c', 'x', raro as unknown as typeof fetch)).rejects.toThrow('no válida');
  });

  it('Jamendo indica error (p. ej. client_id incorrecto)', async () => {
    const conMensaje = vi.fn(async () =>
      respuesta({ headers: { status: 'failed', error_message: 'Invalid client_id' }, results: [] })
    );
    await expect(buscarCanciones('mala', 'x', conMensaje as unknown as typeof fetch)).rejects.toThrow('Invalid client_id');

    const sinMensaje = vi.fn(async () => respuesta({ headers: { status: 'failed' }, results: [] }));
    await expect(buscarCanciones('mala', 'x', sinMensaje as unknown as typeof fetch)).rejects.toThrow('Error de Jamendo');
  });

  it('usa el fetch global por defecto', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => respuesta(exito([]))) as unknown as typeof fetch;
    try {
      await expect(buscarCanciones('clave')).resolves.toEqual([]);
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe('formatearDuracion', () => {
  it('formatea minutos y segundos', () => {
    expect(formatearDuracion(0)).toBe('0:00');
    expect(formatearDuracion(65.9)).toBe('1:05');
    expect(formatearDuracion(600)).toBe('10:00');
  });
  it('valores no válidos -> 0:00', () => {
    expect(formatearDuracion(NaN)).toBe('0:00');
    expect(formatearDuracion(Infinity)).toBe('0:00');
    expect(formatearDuracion(-5)).toBe('0:00');
  });
});
