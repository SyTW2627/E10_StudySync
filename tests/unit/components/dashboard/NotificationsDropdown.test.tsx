// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.fn();
const refreshMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

const getUserMock = vi.fn();
const getSessionMock = vi.fn();
const setAuthMock = vi.fn();
const removeChannelMock = vi.fn();
const limitNotifMock = vi.fn();
const updateNotifMock = vi.fn();
const updateNotifEqMock = vi.fn();
const deleteNotifEqMock = vi.fn();
const updateAmistadMatchMock = vi.fn();
const deleteAmistadMatchMock = vi.fn();
const inPerfilesMock = vi.fn();
const rpcMock = vi.fn();

type RealtimeCallback = (payload: { new?: unknown; old?: unknown }) => void;
let realtimeHandlers: Record<string, RealtimeCallback> = {};

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: getUserMock,
      getSession: getSessionMock,
    },
    realtime: { setAuth: setAuthMock },
    channel: () => {
      const canalObj = {
        on: (
          _tipo: string,
          filtro: { event: string },
          cb: RealtimeCallback
        ) => {
          realtimeHandlers[filtro.event] = cb;
          return canalObj;
        },
        subscribe: () => canalObj,
      };
      return canalObj;
    },
    removeChannel: removeChannelMock,
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (tabla: string) => {
      if (tabla === 'notificaciones') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: limitNotifMock,
              }),
            }),
          }),
          update: (valores: unknown) => {
            updateNotifMock(valores);
            const chain = {
              eq: (...args: unknown[]) => {
                updateNotifEqMock(...args);
                return chain;
              },
              then: (cb: (v: { error: null }) => void) =>
                Promise.resolve({ error: null }).then(cb),
            };
            return chain;
          },
          delete: () => ({
            eq: (...args: unknown[]) => {
              deleteNotifEqMock(...args);
              return Promise.resolve({ error: null });
            },
          }),
        };
      }
      if (tabla === 'amistades') {
        return {
          update: () => ({ match: updateAmistadMatchMock }),
          delete: () => ({ match: deleteAmistadMatchMock }),
        };
      }
      return {
        select: () => ({
          in: inPerfilesMock,
        }),
      };
    },
  }),
}));

import NotificacionesDropdown from '@/components/dashboard/NotificacionesDropdown';

const ahora = Date.now();
const NOTIFS_MOCK = [
  {
    id: 'n-1',
    user_id: 'u-1',
    tipo: 'solicitud_amistad',
    payload: { solicitante_id: 'u-alma', nombre: 'Alma' },
    leida: false,
    created_at: new Date(ahora - 20 * 1000).toISOString(), // Ahora mismo
  },
  {
    id: 'n-2',
    user_id: 'u-1',
    tipo: 'amigo_estudiando',
    payload: {
      amigo_id: 'u-gil',
      nombre: 'Gilberto',
      sala_id: 'sala-fisica',
      nombre_sala: 'Física II · Problemas',
      activa: true,
    },
    leida: false,
    created_at: new Date(ahora - 15 * 60 * 1000).toISOString(), // Hace 15 min
  },
  {
    id: 'n-3',
    user_id: 'u-1',
    tipo: 'logro_desbloqueado',
    payload: {
      logro_id: 4,
      nombre_logro: 'Racha de 5 días',
      icono: 'flame',
    },
    leida: false,
    created_at: new Date(ahora - 2 * 3600 * 1000).toISOString(), // Hace 2 h
  },
  {
    id: 'n-4',
    user_id: 'u-1',
    tipo: 'amistad_aceptada',
    payload: {
      amigo_id: 'u-carlos',
      nombre: 'Carlos',
    },
    leida: true,
    created_at: new Date(ahora - 3 * 86400 * 1000).toISOString(), // Hace 3 d
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  realtimeHandlers = {};

  getUserMock.mockResolvedValue({ data: { user: { id: 'u-1' } } });
  getSessionMock.mockResolvedValue({
    data: { session: { access_token: 'jwt-token-123' } },
  });
  limitNotifMock.mockResolvedValue({ data: NOTIFS_MOCK });
  inPerfilesMock.mockResolvedValue({
    data: [{ id: 'u-alma', avatar_url: 'https://img.test/alma.png' }],
  });
  updateAmistadMatchMock.mockResolvedValue({ error: null });
  deleteAmistadMatchMock.mockResolvedValue({ error: null });
  rpcMock.mockResolvedValue({ error: null });
});

afterEach(() => cleanup());

describe('NotificacionesDropdown', () => {
  it('renderiza la campanita con el contador de no leídas, autentica Realtime y dispara onToggle', async () => {
    const u = userEvent.setup();
    const onToggle = vi.fn();

    render(
      <NotificacionesDropdown
        abierto={false}
        onToggle={onToggle}
        onCerrar={vi.fn()}
      />
    );

    expect(await screen.findByText('3')).toBeTruthy();
    expect(setAuthMock).toHaveBeenCalledWith('jwt-token-123');

    await u.click(screen.getByRole('button', { name: 'Notificaciones' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('muestra "9+" cuando hay más de 9 notificaciones sin leer y omite consulta de avatares si no hay IDs', async () => {
    const muchas = Array.from({ length: 11 }, (_, i) => ({
      id: `n-${i}`,
      user_id: 'u-1',
      tipo: 'logro_desbloqueado',
      payload: { logro_id: i, nombre_logro: `Logro ${i}`, icono: 'desconocido' },
      leida: false,
      created_at: new Date().toISOString(),
    }));
    limitNotifMock.mockResolvedValueOnce({ data: muchas });

    render(
      <NotificacionesDropdown
        abierto={false}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    expect(await screen.findByText('9+')).toBeTruthy();
    expect(inPerfilesMock).not.toHaveBeenCalled();
  });

  it('filtra correctamente por Todas, Sin leer, Salas y Amigos, y formatea tiempos relativos', async () => {
    const u = userEvent.setup();
    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    expect(await screen.findByText('Sin leer · 3')).toBeTruthy();
    expect(screen.getByText('Ahora mismo')).toBeTruthy();
    expect(screen.getByText('Hace 15 min')).toBeTruthy();
    expect(screen.getByText('Hace 2 h')).toBeTruthy();
    expect(screen.getByText('Hace 3 d')).toBeTruthy();
    expect(screen.getByAltText('Alma').getAttribute('src')).toBe(
      'https://img.test/alma.png'
    );

    // Pestaña Sin leer (oculta n-4 que ya estaba leída)
    await u.click(screen.getByRole('button', { name: 'Sin leer · 3' }));
    expect(screen.queryByText(/ha aceptado tu solicitud/)).toBeNull();

    // Pestaña Salas
    await u.click(screen.getByRole('button', { name: 'Salas' }));
    expect(screen.getByText(/Física II · Problemas/)).toBeTruthy();
    expect(screen.queryByText(/te ha enviado una solicitud/)).toBeNull();

    // Pestaña Amigos
    await u.click(screen.getByRole('button', { name: 'Amigos' }));
    expect(screen.getByText(/te ha enviado una solicitud/)).toBeTruthy();
    expect(screen.getByText(/ha aceptado tu solicitud/)).toBeTruthy();
    expect(screen.queryByText(/Física II · Problemas/)).toBeNull();
  });

  it('acepta una solicitud de amistad y elimina la notificación; muestra error si falla', async () => {
    const u = userEvent.setup();
    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    await screen.findByText('Alma');

    // Fallo al aceptar
    updateAmistadMatchMock.mockResolvedValueOnce({
      error: { message: 'Error BD' },
    });
    await u.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(
      await screen.findByText('No se pudo aceptar la solicitud.')
    ).toBeTruthy();

    // Éxito al aceptar
    await u.click(screen.getByRole('button', { name: 'Aceptar' }));
    expect(updateAmistadMatchMock).toHaveBeenLastCalledWith({
      solicitante_id: 'u-alma',
      receptor_id: 'u-1',
    });
    expect(deleteNotifEqMock).toHaveBeenCalledWith('id', 'n-1');
    expect(refreshMock).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByText(/te ha enviado una solicitud de amistad/)).toBeNull()
    );
  });

  it('rechaza una solicitud de amistad y elimina la notificación; muestra error si falla', async () => {
    const u = userEvent.setup();
    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    await screen.findByText('Alma');

    // Fallo al rechazar
    deleteAmistadMatchMock.mockResolvedValueOnce({
      error: { message: 'Error BD' },
    });
    await u.click(screen.getByRole('button', { name: 'Rechazar' }));
    expect(
      await screen.findByText('No se pudo rechazar la solicitud.')
    ).toBeTruthy();

    // Éxito al rechazar
    await u.click(screen.getByRole('button', { name: 'Rechazar' }));
    expect(deleteAmistadMatchMock).toHaveBeenLastCalledWith({
      solicitante_id: 'u-alma',
      receptor_id: 'u-1',
    });
    expect(deleteNotifEqMock).toHaveBeenCalledWith('id', 'n-1');
    await waitFor(() =>
      expect(screen.queryByText(/te ha enviado una solicitud de amistad/)).toBeNull()
    );
  });

  it('une al usuario a la sala del amigo al pulsar Unirme y muestra error si falla el RPC', async () => {
    const u = userEvent.setup();
    const onCerrar = vi.fn();
    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={onCerrar}
      />
    );

    await screen.findByText('Gilberto');

    // Error en RPC
    rpcMock.mockResolvedValueOnce({ error: { message: 'Sala llena' } });
    await u.click(screen.getByRole('button', { name: 'Unirme' }));
    expect(await screen.findByText('Sala llena')).toBeTruthy();
    expect(pushMock).not.toHaveBeenCalled();

    // Éxito en RPC
    await u.click(screen.getByRole('button', { name: 'Unirme' }));
    expect(rpcMock).toHaveBeenLastCalledWith('unirse_sala', {
      p_sala_id: 'sala-fisica',
    });
    expect(updateNotifEqMock).toHaveBeenCalledWith('id', 'n-2');
    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith('/sala/sala-fisica')
    );
    expect(onCerrar).toHaveBeenCalled();
  });

  it('muestra Sesión finalizada sin botón Unirme cuando activa es false, soporta invitacion_sala e ignora tipos desconocidos', async () => {
    const u = userEvent.setup();
    limitNotifMock.mockResolvedValueOnce({
      data: [
        {
          id: 'n-fin',
          user_id: 'u-1',
          tipo: 'amigo_estudiando',
          payload: {
            amigo_id: 'u-gil',
            nombre: 'Gilberto',
            sala_id: 'sala-fisica',
            nombre_sala: 'Física II · Problemas',
            activa: false,
          },
          leida: false,
          created_at: new Date().toISOString(),
        },
        {
          id: 'n-inv',
          user_id: 'u-1',
          tipo: 'invitacion_sala',
          payload: {
            invitado_por: 'Elena',
            sala_id: 'sala-algebra',
            nombre_sala: 'Álgebra Lineal',
          },
          leida: true,
          created_at: new Date().toISOString(),
        },
        {
          id: 'n-aceptada-unread',
          user_id: 'u-1',
          tipo: 'amistad_aceptada',
          payload: { amigo_id: 'u-mario', nombre: 'Mario' },
          leida: false,
          created_at: new Date().toISOString(),
        },
        {
          id: 'n-otro',
          user_id: 'u-1',
          tipo: 'solicitud_profesor_revisada',
          payload: { estado: 'aprobada' },
          leida: false,
          created_at: new Date().toISOString(),
        },
      ],
    });

    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    expect(await screen.findByText(/estuvo estudiando en/)).toBeTruthy();
    expect(screen.getByText('Sesión finalizada')).toBeTruthy();
    expect(screen.getByText(/te invita a la sala/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Unirme' })).toHaveLength(1);

    // Clic sobre tarjeta no leída la marca como leída
    await u.click(screen.getByText(/ha aceptado tu solicitud de amistad/));
    expect(updateNotifEqMock).toHaveBeenCalledWith('id', 'n-aceptada-unread');
  });

  it('navega a /logros al pulsar una notificación de logro desbloqueado', async () => {
    const u = userEvent.setup();
    const onCerrar = vi.fn();
    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={onCerrar}
      />
    );

    await u.click(await screen.findByText('Racha de 5 días'));

    expect(updateNotifEqMock).toHaveBeenCalledWith('id', 'n-3');
    expect(onCerrar).toHaveBeenCalled();
    expect(pushMock).toHaveBeenCalledWith('/logros');
  });

  it('marca todas como leídas y cierra al pulsar el fondo', async () => {
    const u = userEvent.setup();
    const onCerrar = vi.fn();
    const { container } = render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={onCerrar}
      />
    );

    await screen.findByText('Sin leer · 3');
    await u.click(
      screen.getByRole('button', { name: /Marcar todo como leído/i })
    );

    expect(updateNotifMock).toHaveBeenCalledWith({ leida: true });
    expect(await screen.findByText('Sin leer')).toBeTruthy();
    expect(screen.queryAllByLabelText('Sin leer')).toHaveLength(0);

    const overlay = container.querySelector('.fixed.inset-0') as HTMLElement;
    await u.click(overlay);
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('sincroniza eventos INSERT, UPDATE y DELETE de Supabase Realtime y limpia el canal al desmontar', async () => {
    const { unmount } = render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    await screen.findByText('Sin leer · 3');

    // INSERT en tiempo real (deduplicado si llega dos veces)
    const nuevaNotif = {
      id: 'n-rt',
      user_id: 'u-1',
      tipo: 'logro_desbloqueado',
      payload: { logro_id: 9, nombre_logro: 'Madrugador', icono: 'sunrise' },
      leida: false,
      created_at: new Date().toISOString(),
    };
    act(() => {
      realtimeHandlers.INSERT?.({ new: nuevaNotif });
      realtimeHandlers.INSERT?.({ new: nuevaNotif });
    });
    expect(await screen.findByText('Madrugador')).toBeTruthy();
    expect(screen.getByText('Sin leer · 4')).toBeTruthy();

    // UPDATE en tiempo real (amigo sale de la sala -> activa: false)
    act(() => {
      realtimeHandlers.UPDATE?.({
        new: {
          ...NOTIFS_MOCK[1],
          payload: { ...NOTIFS_MOCK[1].payload, activa: false },
        },
      });
    });
    expect(await screen.findByText('Sesión finalizada')).toBeTruthy();

    // DELETE en tiempo real (con id válido y sin id)
    act(() => {
      realtimeHandlers.DELETE?.({ old: {} });
      realtimeHandlers.DELETE?.({ old: { id: 'n-rt' } });
    });
    await waitFor(() => expect(screen.queryByText('Madrugador')).toBeNull());

    unmount();
    expect(removeChannelMock).toHaveBeenCalled();
  });

  it('respeta las preferencias guardadas en localStorage y maneja usuario sin sesión o JSON corrupto', async () => {
    localStorage.setItem(
      'studysync_notif_prefs',
      JSON.stringify({ friendRequests: false, roomInvites: false })
    );

    const { unmount } = render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    expect(await screen.findByText('Sin leer · 1')).toBeTruthy();
    expect(screen.queryByText('Alma')).toBeNull();
    expect(screen.queryByText('Gilberto')).toBeNull();
    unmount();

    // JSON corrupto + usuario sin sesión
    localStorage.setItem('studysync_notif_prefs', '{json-roto');
    getUserMock.mockResolvedValueOnce({ data: { user: null } });

    render(
      <NotificacionesDropdown
        abierto={true}
        onToggle={vi.fn()}
        onCerrar={vi.fn()}
      />
    );

    expect(
      await screen.findByText('No tienes notificaciones en esta sección.')
    ).toBeTruthy();
  });
});