// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('reproducirSonidoVoz', () => {
  it('no lanza error si el navegador no soporta AudioContext', async () => {
    const { reproducirSonidoVoz } = await import('@/lib/rooms/voice-sounds');
    expect(() => reproducirSonidoVoz('unirse')).not.toThrow();
  });

  it('reutiliza AudioContext, reanuda si está suspendido y programa las notas', async () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const setFreqMock = vi.fn();
    const resumeMock = vi.fn().mockResolvedValue(undefined);
    let instancias = 0;

    class AudioContextMock {
      state = 'suspended';
      currentTime = 1.5;
      destination = {};
      constructor() {
        instancias += 1;
      }
      resume = resumeMock;
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime: setFreqMock },
          connect: vi.fn(),
          start: startMock,
          stop: stopMock,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        };
      }
    }

    vi.stubGlobal('AudioContext', AudioContextMock);
    const { reproducirSonidoVoz } = await import('@/lib/rooms/voice-sounds');

    reproducirSonidoVoz('unirse');
    reproducirSonidoVoz('micro_on');
    reproducirSonidoVoz('micro_off');
    reproducirSonidoVoz('salir');

    expect(instancias).toBe(1);
    expect(resumeMock).toHaveBeenCalled();
    expect(startMock).toHaveBeenCalledTimes(8);
    expect(stopMock).toHaveBeenCalledTimes(8);
    expect(setFreqMock).toHaveBeenCalledWith(440, 1.5);
    expect(setFreqMock).toHaveBeenCalledWith(587.33, 1.57);
  });

  it('ignora errores internos de Web Audio API sin romper la UI', async () => {
    class AudioContextRoto {
      state = 'running';
      currentTime = 0;
      createOscillator() {
        throw new Error('Blocked by browser');
      }
    }

    vi.stubGlobal('AudioContext', AudioContextRoto);
    const { reproducirSonidoVoz } = await import('@/lib/rooms/voice-sounds');
    expect(() => reproducirSonidoVoz('salir')).not.toThrow();
  });
});