import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Handler = (arg: { payload?: unknown }) => void;

const handlers = new Map<string, Handler>();
let subscribeCb: ((status: string) => void) | null = null;

const mockSend = vi.fn();
const mockTrack = vi.fn();
const mockPresenceState = vi.fn(() => ({}) as Record<string, unknown>);
const mockCanal = {
  on: vi.fn((tipo: string, filtro: { event: string }, cb: Handler) => {
    handlers.set(`${tipo}:${filtro.event}`, cb);
    return mockCanal;
  }),
  subscribe: vi.fn((cb: (status: string) => void) => {
    subscribeCb = cb;
    return mockCanal;
  }),
  send: mockSend,
  track: mockTrack,
  presenceState: mockPresenceState,
};
const mockChannel = vi.fn<(...args: unknown[]) => typeof mockCanal>(() => mockCanal);
const mockRemoveChannel = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ channel: mockChannel, removeChannel: mockRemoveChannel }),
}));

import ChatSala from '@/components/salas/ChatSala';
import { MAX_LONGITUD_MENSAJE } from '@/lib/salas/chat';

const recibir = (payload: unknown) =>
  act(() => handlers.get('broadcast:mensaje')?.({ payload }));

const mensajeRemoto = {
  id: 'r-1',
  autorId: 'otro',
  autorNombre: 'Rebeca',
  contenido: '¿Alguien me explica la diferencia simétrica?',
  enviadoEn: '2026-11-24T16:42:00.000Z',
};

const renderChat = () =>
  render(<ChatSala salaId="sala-1" userId="yo" nombreUsuario="Pablo" />);

beforeEach(() => {
  vi.clearAllMocks();
  handlers.clear();
  subscribeCb = null;
  mockSend.mockResolvedValue('ok');
  localStorage.clear();
});
afterEach(cleanup);

describe('ChatSala', () => {
  it('se suscribe al canal de la sala y anuncia su presencia al conectarse', () => {
    renderChat();
    expect(mockChannel).toHaveBeenCalledWith('chat-sala-1', {
      config: { broadcast: { self: false, ack: true }, presence: { key: 'yo' } },
    });
    expect(screen.getByText(/Aún no hay mensajes/)).toBeTruthy();

    act(() => subscribeCb?.('CHANNEL_ERROR'));
    expect(mockTrack).not.toHaveBeenCalled();
    act(() => subscribeCb?.('SUBSCRIBED'));
    expect(mockTrack).toHaveBeenCalledWith({ nombre: 'Pablo' });
  });

  it('muestra los mensajes que llegan de otros e ignora los mal formados o repetidos', async () => {
    renderChat();
    await recibir(mensajeRemoto);
    await recibir(mensajeRemoto);
    await recibir({ contenido: 'sin autor' });

    expect(screen.getByText('Rebeca')).toBeTruthy();
    expect(screen.getAllByText(mensajeRemoto.contenido)).toHaveLength(1);
    expect(screen.queryByText('sin autor')).toBeNull();
    expect(screen.queryByText(/Aún no hay mensajes/)).toBeNull();
  });

  it('envía un mensaje propio, lo muestra como "Tú" y vacía la caja', async () => {
    const u = userEvent.setup();
    renderChat();
    const caja = screen.getByLabelText('Escribe un mensaje');

    await u.type(caja, '  Hola a todos  {Enter}');

    expect(mockSend).toHaveBeenCalledTimes(1);
    const enviado = mockSend.mock.calls[0][0] as { type: string; event: string; payload: Record<string, string> };
    expect(enviado).toMatchObject({
      type: 'broadcast',
      event: 'mensaje',
      payload: { autorId: 'yo', autorNombre: 'Pablo', contenido: 'Hola a todos' },
    });
    expect(await screen.findByText('Hola a todos')).toBeTruthy();
    expect(screen.getByText('Tú')).toBeTruthy();
    expect((caja as HTMLInputElement).value).toBe('');
  });

  it('el botón de enviar está desactivado con la caja vacía o solo con espacios', async () => {
    const u = userEvent.setup();
    renderChat();
    const boton = screen.getByRole('button', { name: 'Enviar mensaje' }) as HTMLButtonElement;
    expect(boton.disabled).toBe(true);
    await u.type(screen.getByLabelText('Escribe un mensaje'), '   ');
    expect(boton.disabled).toBe(true);
  });

  it('con solo espacios no envía nada al pulsar Enter', async () => {
    const u = userEvent.setup();
    renderChat();
    await u.type(screen.getByLabelText('Escribe un mensaje'), '   {Enter}');
    expect(mockSend).not.toHaveBeenCalled();
  });

  it('si el formulario se envía vacío igualmente, muestra el error; al escribir se borra', async () => {
    const u = userEvent.setup();
    renderChat();
    const caja = screen.getByLabelText('Escribe un mensaje');

    fireEvent.submit(caja.closest('form')!);
    expect(mockSend).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('El mensaje está vacío');

    await u.type(caja, 'a');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('si el envío falla, avisa y conserva el texto', async () => {
    const u = userEvent.setup();
    mockSend.mockResolvedValue('timed out');
    renderChat();
    const caja = screen.getByLabelText('Escribe un mensaje') as HTMLInputElement;

    await u.type(caja, 'No llega{Enter}');

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/No se pudo enviar/);
    expect(caja.value).toBe('No llega');
    expect(screen.queryByText('Tú')).toBeNull();
  });

  it('ignora un segundo envío mientras el primero está en curso', async () => {
    const u = userEvent.setup();
    let resolver: (v: string) => void = () => {};
    mockSend.mockReturnValueOnce(new Promise((r) => { resolver = r; }));
    renderChat();
    const caja = screen.getByLabelText('Escribe un mensaje');

    await u.type(caja, 'uno{Enter}');
    await u.type(caja, '{Enter}');
    expect(mockSend).toHaveBeenCalledTimes(1);

    await act(async () => resolver('ok'));
    expect(screen.getByText('uno')).toBeTruthy();
  });

  it('limita la longitud de la caja al máximo permitido', () => {
    renderChat();
    expect(screen.getByLabelText('Escribe un mensaje').getAttribute('maxLength')).toBe(
      String(MAX_LONGITUD_MENSAJE)
    );
  });

  it('cuenta las personas conectadas por presencia (mínimo 1)', () => {
    renderChat();
    const contador = () => screen.getByTestId('chat-conectados').textContent?.trim();
    expect(contador()).toBe('1');

    mockPresenceState.mockReturnValue({ yo: [{}], otro: [{}], tercero: [{}] });
    act(() => handlers.get('presence:sync')?.({}));
    expect(contador()).toBe('3');

    mockPresenceState.mockReturnValue({});
    act(() => handlers.get('presence:sync')?.({}));
    expect(contador()).toBe('1');
  });

  it('cierra el canal al desmontar', async () => {
    const { unmount } = renderChat();
    unmount();
    expect(mockRemoveChannel).toHaveBeenCalledWith(mockCanal);
  });

  it('al cambiar de sala cierra el canal anterior y abre el nuevo', async () => {
    const u = userEvent.setup();
    const { rerender } = renderChat();
    // Cambiar de sala recrea el canal: el anterior se elimina y se crea otro
    rerender(<ChatSala salaId="sala-2" userId="yo" nombreUsuario="Pablo" />);
    expect(mockRemoveChannel).toHaveBeenCalledTimes(1);
    expect(mockChannel).toHaveBeenLastCalledWith('chat-sala-2', expect.anything());
    await u.type(screen.getByLabelText('Escribe un mensaje'), 'hola{Enter}');
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it('muestra el chat normalmente sin concentration en localStorage', async () => {
    await act(async () => {
      render(<ChatSala salaId="sala-1" userId="yo" nombreUsuario="Pablo" fasePomodoro="estudio" />);
    });
    expect(screen.getByLabelText('Escribe un mensaje')).toBeTruthy();
    expect(screen.queryByText('Modo concentración activo')).toBeNull();
  });

  it('muestra el chat cuando concentración activa pero la fase no es estudio', async () => {
    localStorage.setItem('studysync_study_prefs', JSON.stringify({ concentration: true }));
    await act(async () => {
      render(<ChatSala salaId="sala-1" userId="yo" nombreUsuario="Pablo" fasePomodoro="descanso_corto" />);
    });
    expect(screen.getByLabelText('Escribe un mensaje')).toBeTruthy();
    expect(screen.queryByText('Modo concentración activo')).toBeNull();
  });

  it('oculta el chat y muestra el overlay cuando concentration=true y fase=estudio', async () => {
    localStorage.setItem('studysync_study_prefs', JSON.stringify({ concentration: true }));
    await act(async () => {
      render(<ChatSala salaId="sala-1" userId="yo" nombreUsuario="Pablo" fasePomodoro="estudio" />);
    });
    expect(screen.getByText('Modo concentración activo')).toBeTruthy();
    expect(screen.getByText(/El chat se oculta durante los bloques de estudio/)).toBeTruthy();
    expect(screen.queryByLabelText('Escribe un mensaje')).toBeNull();
  });

  it('el encabezado siempre es visible en modo concentración', async () => {
    localStorage.setItem('studysync_study_prefs', JSON.stringify({ concentration: true }));
    await act(async () => {
      render(<ChatSala salaId="sala-1" userId="yo" nombreUsuario="Pablo" fasePomodoro="estudio" />);
    });
    expect(screen.getByText('Chat de la sala')).toBeTruthy();
    expect(screen.getByTestId('chat-conectados')).toBeTruthy();
  });
});
