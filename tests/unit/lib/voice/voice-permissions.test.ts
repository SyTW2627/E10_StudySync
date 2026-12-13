import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const listParticipants = vi.fn();
const updateParticipant = vi.fn();
const roomServiceCtor = vi.fn();

vi.mock('livekit-server-sdk', () => ({
  TrackSource: { MICROPHONE: 2 },
  RoomServiceClient: class {
    constructor(...args: unknown[]) {
      roomServiceCtor(...args);
    }
    listParticipants = listParticipants;
    updateParticipant = updateParticipant;
  },
}));

import {
  microfonoPermitidoEnFase,
  nombreSalaVoz,
  permisosVoz,
  sincronizarPermisosVozSala,
  urlApiLiveKit,
} from '@/lib/voice/voice-permissions';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('LIVEKIT_API_KEY', 'key');
  vi.stubEnv('LIVEKIT_API_SECRET', 'secret');
  vi.stubEnv('NEXT_PUBLIC_LIVEKIT_URL', 'wss://demo.livekit.cloud');
});

afterEach(() => vi.unstubAllEnvs());

describe('reglas de permisos', () => {
  it('solo deja hablar en los descansos', () => {
    expect(microfonoPermitidoEnFase('descanso_corto')).toBe(true);
    expect(microfonoPermitidoEnFase('descanso_largo')).toBe(true);
    expect(microfonoPermitidoEnFase('estudio')).toBe(false);
    expect(microfonoPermitidoEnFase(null)).toBe(false);
    expect(microfonoPermitidoEnFase(undefined)).toBe(false);
  });

  it('construye los permisos completos de LiveKit', () => {
    expect(permisosVoz(true)).toEqual({
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: [2],
    });
    expect(permisosVoz(false)).toEqual({
      canPublish: false,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: [],
    });
  });

  it('nombra la sala de voz y traduce la URL de websocket a la API HTTP', () => {
    expect(nombreSalaVoz('abc')).toBe('sala-abc');
    expect(urlApiLiveKit('wss://demo.livekit.cloud')).toBe('https://demo.livekit.cloud');
    expect(urlApiLiveKit('ws://localhost:7880')).toBe('http://localhost:7880');
    expect(urlApiLiveKit('https://ya.es.http')).toBe('https://ya.es.http');
  });
});

describe('sincronizarPermisosVozSala', () => {
  it('no hace nada si LiveKit no está configurado', async () => {
    vi.stubEnv('LIVEKIT_API_SECRET', '');
    expect(await sincronizarPermisosVozSala('s-1', 'estudio')).toBe(0);
    expect(roomServiceCtor).not.toHaveBeenCalled();
  });

  it('quita el permiso de hablar a todos en la fase de estudio', async () => {
    listParticipants.mockResolvedValueOnce([{ identity: 'u-1' }, { identity: 'u-2' }]);
    updateParticipant.mockResolvedValue({});

    expect(await sincronizarPermisosVozSala('s-1', 'estudio')).toBe(2);

    expect(roomServiceCtor).toHaveBeenCalledWith('https://demo.livekit.cloud', 'key', 'secret');
    expect(listParticipants).toHaveBeenCalledWith('sala-s-1');
    expect(updateParticipant).toHaveBeenCalledWith('sala-s-1', 'u-1', {
      permission: permisosVoz(false),
    });
    expect(updateParticipant).toHaveBeenCalledWith('sala-s-1', 'u-2', {
      permission: permisosVoz(false),
    });
  });

  it('devuelve el permiso en los descansos', async () => {
    listParticipants.mockResolvedValueOnce([{ identity: 'u-1' }]);
    updateParticipant.mockResolvedValue({});

    await sincronizarPermisosVozSala('s-1', 'descanso_largo');

    expect(updateParticipant).toHaveBeenCalledWith('sala-s-1', 'u-1', {
      permission: permisosVoz(true),
    });
  });

  it('no falla si la llamada todavía no existe en LiveKit', async () => {
    listParticipants.mockRejectedValueOnce(new Error('room not found'));
    expect(await sincronizarPermisosVozSala('s-1', 'estudio')).toBe(0);
    expect(updateParticipant).not.toHaveBeenCalled();
  });

  it('sigue con los demás si falla la actualización de uno', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    listParticipants.mockResolvedValueOnce([{ identity: 'u-1' }, { identity: 'u-2' }]);
    updateParticipant.mockRejectedValueOnce(new Error('se fue')).mockResolvedValueOnce({});

    expect(await sincronizarPermisosVozSala('s-1', 'estudio')).toBe(1);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
