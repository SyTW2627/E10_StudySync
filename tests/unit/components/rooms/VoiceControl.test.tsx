// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const setMicrophoneEnabledMock = vi.fn();
let micActivoMock = true;
let estadoConexionMock = 'connected';
let participantesMock: Array<{ identity: string; name?: string; isSpeaking: boolean }> = [];
let callbacksRoom: {
  onDisconnected?: () => void;
  onMediaDeviceFailure?: (f?: string) => void;
  onError?: (e: Error) => void;
} = {};
let ultimasPropsRoom: Record<string, unknown> = {};

vi.mock('livekit-client', () => ({
  ConnectionState: {
    Connected: 'connected',
    Connecting: 'connecting',
    Reconnecting: 'reconnecting',
    Disconnected: 'disconnected',
  },
  MediaDeviceFailure: {
    PermissionDenied: 'PermissionDenied',
    NotFound: 'NotFound',
    DeviceInUse: 'DeviceInUse',
    Other: 'Other',
  },
}));

vi.mock('@livekit/components-react', () => ({
  LiveKitRoom: ({
    children,
    onDisconnected,
    onMediaDeviceFailure,
    onError,
    ...rest
  }: {
    children: ReactNode;
    onDisconnected?: () => void;
    onMediaDeviceFailure?: (f?: string) => void;
    onError?: (e: Error) => void;
  }) => {
    callbacksRoom = { onDisconnected, onMediaDeviceFailure, onError };
    ultimasPropsRoom = rest;
    return <div data-testid="livekit-room">{children}</div>;
  },
  RoomAudioRenderer: () => <div data-testid="room-audio-renderer" />,
  StartAudio: () => null,
  useConnectionState: () => estadoConexionMock,
  useParticipants: () => participantesMock,
  useLocalParticipant: () => ({
    isMicrophoneEnabled: micActivoMock,
    localParticipant: { setMicrophoneEnabled: setMicrophoneEnabledMock },
  }),
}));

import ControlesVoz from '@/components/salas/VoiceControl';

beforeEach(() => {
  vi.clearAllMocks();
  micActivoMock = true;
  estadoConexionMock = 'connected';
  participantesMock = [
    { identity: 'u-1', name: 'Pablo', isSpeaking: false },
    { identity: 'u-2', name: 'Ana', isSpeaking: true },
  ];
  callbacksRoom = {};
  ultimasPropsRoom = {};
  setMicrophoneEnabledMock.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('ControlesVoz', () => {
  it('muestra estado conectando y contador en voz cuando nadie está hablando', async () => {
    const u = userEvent.setup();
    estadoConexionMock = 'connecting';
    participantesMock = [
      { identity: 'u-1', name: 'Pablo', isSpeaking: false },
      { identity: 'u-2', isSpeaking: false },
    ];
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    const { rerender } = render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    expect(screen.getByText('Conectando...')).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: 'Silenciar micrófono' }) as HTMLButtonElement).disabled
    ).toBe(true);

    estadoConexionMock = 'connected';
    rerender(<ControlesVoz salaId="sala-1" />);
    expect(screen.getByText('2 en voz')).toBeTruthy();
  });

  it('cubre fallos de dispositivo (onMediaDeviceFailure), errores de sala (onError) y onDisconnected', async () => {
    const u = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
          { status: 200 }
        )
      )
    );

    render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    // Ramas restantes de mensajeFalloMicrofono
    act(() => callbacksRoom.onMediaDeviceFailure?.('PermissionDenied'));
    expect(screen.getByRole('alert').textContent).toContain('Permiso de micrófono denegado');

    act(() => callbacksRoom.onMediaDeviceFailure?.('DeviceInUse'));
    expect(screen.getByRole('alert').textContent).toContain('en uso por otra app');

    act(() => callbacksRoom.onMediaDeviceFailure?.('Other'));
    expect(screen.getByRole('alert').textContent).toContain('No se pudo acceder al micrófono');

    // onError por nombre de error de media -> mantiene la sala abierta
    const errNombre = new Error('denied');
    errNombre.name = 'NotAllowedError';
    act(() => callbacksRoom.onError?.(errNombre));
    expect(screen.getByTestId('livekit-room')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('modo escucha');

    // onError por mensaje de media (regex) -> mantiene la sala abierta
    act(() => callbacksRoom.onError?.(new Error('getUserMedia failed')));
    expect(screen.getByTestId('livekit-room')).toBeTruthy();

    // onError genérico -> desconecta la sala
    act(() => callbacksRoom.onError?.(new Error('WebSocket cerrado')));
    expect(screen.queryByTestId('livekit-room')).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Se perdió la conexión');

    // Reconexión y desconexión remota (onDisconnected)
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    act(() => callbacksRoom.onDisconnected?.());
    expect(screen.queryByTestId('livekit-room')).toBeNull();
  });

  it('muestra avisos específicos si alternarMicrofono falla por NotFoundError o error genérico', async () => {
    const u = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    const errNotFound = new Error('No device');
    errNotFound.name = 'NotFoundError';
    setMicrophoneEnabledMock.mockRejectedValueOnce(errNotFound);

    await u.click(screen.getByRole('button', { name: 'Silenciar micrófono' }));
    expect((await screen.findByRole('alert')).textContent).toContain('No se detectó micrófono');

    setMicrophoneEnabledMock.mockRejectedValueOnce('fallo inesperado');
    await u.click(screen.getByRole('button', { name: 'Silenciar micrófono' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'No se pudo cambiar el estado del micrófono'
    );
  });

  it('gestiona error de red, respuesta sin JSON y AbortError al pedir el token', async () => {
    const u = userEvent.setup();

    // 1. Error de red
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'));
    render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Error de red');

    // 2. Respuesta 500 con cuerpo no JSON (usa fallback)
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Error plano', { status: 500 })
    );
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'No se pudo conectar a la llamada de voz.'
    );

    // 3. AbortError ignorado en silencio
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(abortErr);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('pide token al pulsar Voz, monta LiveKitRoom solo con audio y muestra quién habla', async () => {
    const u = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    render(<ControlesVoz salaId="sala-1" />);

    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/salas/sala-1/voz/token',
      expect.objectContaining({ method: 'POST' })
    );
    expect(await screen.findByTestId('livekit-room')).toBeTruthy();
    expect(screen.getByTestId('room-audio-renderer')).toBeTruthy();
    expect(ultimasPropsRoom).toMatchObject({
      token: 'tok-123',
      serverUrl: 'wss://demo.livekit.cloud',
      audio: true,
      video: false,
    });
    expect(screen.getByText('Ana habla')).toBeTruthy();
  });

  it('permite silenciar el micrófono y colgar la llamada', async () => {
    const u = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    await u.click(screen.getByRole('button', { name: 'Silenciar micrófono' }));
    expect(setMicrophoneEnabledMock).toHaveBeenCalledWith(false);

    await u.click(screen.getByRole('button', { name: 'Salir de la llamada de voz' }));
    expect(screen.queryByTestId('livekit-room')).toBeNull();
    expect(screen.getByRole('button', { name: 'Unirse a la llamada de voz' })).toBeTruthy();
  });

  it('mantiene al usuario en modo escucha si falla el permiso de micrófono', async () => {
    const u = userEvent.setup();
    micActivoMock = false;
    const errPermiso = new Error('Permission denied');
    errPermiso.name = 'NotAllowedError';
    setMicrophoneEnabledMock.mockRejectedValueOnce(errPermiso);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    await u.click(screen.getByRole('button', { name: 'Activar micrófono' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('modo escucha');
    // Sigue conectado escuchando
    expect(screen.getByTestId('livekit-room')).toBeTruthy();

    // También cubre onMediaDeviceFailure
    act(() => {
      callbacksRoom.onMediaDeviceFailure?.('NotFound');
    });
    expect(screen.getByRole('alert').textContent).toContain('No se detectó micrófono');
  });

  it('muestra aviso si el endpoint de token rechaza la petición (403)', async () => {
    const u = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'No tienes acceso a la llamada de esta sala' }), {
        status: 403,
      })
    );

    render(<ControlesVoz salaId="sala-1" />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toContain('No tienes acceso a la llamada de esta sala');
    expect(screen.queryByTestId('livekit-room')).toBeNull();

    await u.click(screen.getByRole('button', { name: 'Cerrar aviso de voz' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('cuelga automáticamente cuando desactivar pasa a true', async () => {
    const u = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    const { rerender } = render(<ControlesVoz salaId="sala-1" desactivar={false} />);
    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    rerender(<ControlesVoz salaId="sala-1" desactivar={true} />);

    await waitFor(() => expect(screen.queryByTestId('livekit-room')).toBeNull());
    expect(
      (screen.getByRole('button', { name: 'Unirse a la llamada de voz' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it('bloquea y silencia automáticamente el micrófono cuando microfonoPermitido es false', async () => {
    const u = userEvent.setup();
    micActivoMock = false;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ token: 'tok-123', url: 'wss://demo.livekit.cloud' }),
        { status: 200 }
      )
    );

    const { rerender } = render(
      <ControlesVoz salaId="sala-1" microfonoPermitido={false} />
    );

    await u.click(screen.getByRole('button', { name: 'Unirse a la llamada de voz' }));
    await screen.findByTestId('livekit-room');

    expect(ultimasPropsRoom).toMatchObject({ audio: false });
    const btnMicro = screen.getByRole('button', {
      name: 'Micrófono disponible solo en descansos',
    }) as HTMLButtonElement;
    expect(btnMicro.disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('modo escucha hasta el descanso');

    // Al pasar a descanso se habilita el botón y desaparece el aviso de estudio
    rerender(<ControlesVoz salaId="sala-1" microfonoPermitido={true} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Activar micrófono' }) as HTMLButtonElement).disabled
    ).toBe(false);

    // Simulamos que el usuario enciende el micro durante el descanso
    micActivoMock = true;
    rerender(<ControlesVoz salaId="sala-1" microfonoPermitido={true} />);

    // Al volver a estudio con el micro encendido, lo apaga automáticamente
    rerender(<ControlesVoz salaId="sala-1" microfonoPermitido={false} />);
    await waitFor(() =>
      expect(setMicrophoneEnabledMock).toHaveBeenCalledWith(false)
    );
    expect(screen.getByRole('alert').textContent).toContain('micrófono silenciado');
  });
});