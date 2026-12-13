import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => createClient(),
}));

const addGrantMock = vi.fn();
const toJwtMock = vi.fn();
const accessTokenCtorMock = vi.fn();

vi.mock('livekit-server-sdk', () => ({
  TrackSource: { MICROPHONE: 2 },
  RoomServiceClient: class {},
  AccessToken: class {
    constructor(...args: unknown[]) {
      accessTokenCtorMock(...args);
    }
    addGrant = addGrantMock;
    toJwt = toJwtMock;
  },
}));

import { POST } from '@/app/api/salas/[id]/voz/token/route';

function crearSupabaseMock(opciones?: {
  user?: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  authError?: { message: string } | null;
  participacion?: { perfil_id: string } | null;
  partError?: { message: string } | null;
  perfil?: { nombre: string | null } | null;
  fase?: string | null;
}) {
  const maybeSinglePart = vi.fn().mockResolvedValue({
    data: opciones?.participacion !== undefined ? opciones.participacion : { perfil_id: 'u-1' },
    error: opciones?.partError ?? null,
  });
  const eqActiva = vi.fn(() => ({ maybeSingle: maybeSinglePart }));
  const eqPerfil = vi.fn(() => ({ eq: eqActiva }));
  const eqSala = vi.fn(() => ({ eq: eqPerfil }));
  const selectPart = vi.fn(() => ({ eq: eqSala }));

  const maybeSinglePerfil = vi.fn().mockResolvedValue({
    data: opciones?.perfil !== undefined ? opciones.perfil : { nombre: 'Pablo' },
    error: null,
  });
  const eqPerfilId = vi.fn(() => ({ maybeSingle: maybeSinglePerfil }));
  const selectPerfil = vi.fn(() => ({ eq: eqPerfilId }));

  const maybeSinglePomodoro = vi.fn().mockResolvedValue({
    data: opciones?.fase === null ? null : { fase: opciones?.fase ?? 'descanso_corto' },
    error: null,
  });
  const selectPomodoro = vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: maybeSinglePomodoro })) }));

  const from = vi.fn((tabla: string) => {
    if (tabla === 'participantes') return { select: selectPart };
    if (tabla === 'pomodoro') return { select: selectPomodoro };
    return { select: selectPerfil };
  });

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: {
          user:
            opciones?.user !== undefined
              ? opciones.user
              : { id: 'u-1', email: 'pablo@ull.edu.es', user_metadata: {} },
        },
        error: opciones?.authError ?? null,
      }),
    },
    from,
  };
}

function crearRequest() {
  return new Request('http://localhost/api/salas/sala-1/voz/token', { method: 'POST' });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('LIVEKIT_API_KEY', 'api-key-test');
  vi.stubEnv('LIVEKIT_API_SECRET', 'api-secret-test');
  vi.stubEnv('NEXT_PUBLIC_LIVEKIT_URL', 'wss://demo.livekit.cloud');
  toJwtMock.mockResolvedValue('jwt-livekit-valido');
});

afterEach(() => vi.unstubAllEnvs());

describe('POST /api/salas/[id]/voz/token', () => {
  it('devuelve 400 si el id de sala está vacío', async () => {
    const res = await POST(crearRequest(), { params: Promise.resolve({ id: '' }) });
    expect(res.status).toBe(400);
    expect(createClient).not.toHaveBeenCalled();
  });

  it('devuelve 500 si faltan variables de entorno de LiveKit', async () => {
    vi.stubEnv('LIVEKIT_API_SECRET', '');
    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'LiveKit no está configurado en el servidor.' });
  });

  it('devuelve 401 si el usuario no está autenticado', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ user: null }));
    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'No autenticado' });
  });

  it('devuelve 500 si falla la consulta de participantes', async () => {
    createClient.mockResolvedValueOnce(
      crearSupabaseMock({ partError: { message: 'Error BD' }, participacion: null })
    );
    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Error BD' });
  });

  it('devuelve 403 si el usuario no es participante activo de la sala', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ participacion: null }));
    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });
    expect(res.status).toBe(403);
    expect(accessTokenCtorMock).not.toHaveBeenCalled();
  });

  it('devuelve 200 con JWT restringido solo a micrófono y nombre del perfil', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ perfil: { nombre: 'Pablo Pérez' } }));

    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-42' }) });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      token: 'jwt-livekit-valido',
      url: 'wss://demo.livekit.cloud',
      roomName: 'sala-sala-42',
    });
    expect(accessTokenCtorMock).toHaveBeenCalledWith('api-key-test', 'api-secret-test', {
      identity: 'u-1',
      name: 'Pablo Pérez',
      ttl: '2h',
    });
    expect(addGrantMock).toHaveBeenCalledWith({
      roomJoin: true,
      room: 'sala-sala-42',
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: [2],
    });
  });

  it('en fase de estudio el token no deja publicar audio', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ fase: 'estudio' }));

    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });

    expect(res.status).toBe(200);
    expect(addGrantMock).toHaveBeenCalledWith({
      roomJoin: true,
      room: 'sala-sala-1',
      canPublish: false,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: [],
    });
  });

  it('si la sala no tiene Pomodoro el token tampoco deja publicar', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ fase: null }));

    await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });

    expect(addGrantMock).toHaveBeenCalledWith(expect.objectContaining({ canPublish: false }));
  });

  it('usa metadatos o correo como nombre alternativo si el perfil no tiene nombre', async () => {
    createClient.mockResolvedValueOnce(
      crearSupabaseMock({
        perfil: { nombre: null },
        user: { id: 'u-2', email: 'ana@ull.edu.es', user_metadata: {} },
      })
    );

    const res = await POST(crearRequest(), { params: Promise.resolve({ id: 'sala-1' }) });
    expect(res.status).toBe(200);
    expect(accessTokenCtorMock).toHaveBeenCalledWith(
      'api-key-test',
      'api-secret-test',
      expect.objectContaining({ identity: 'u-2', name: 'ana' })
    );
  });
});