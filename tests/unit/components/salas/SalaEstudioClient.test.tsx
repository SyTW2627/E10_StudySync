// @vitest-environment jsdom
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const iniciarSesionSala = vi.fn();
const finalizarSesionSala = vi.fn();
const abandonarSala = vi.fn();

vi.mock('@/lib/salas/sesiones-actions', () => ({
  iniciarSesionSala: (...a: unknown[]) => iniciarSesionSala(...a),
  finalizarSesionSala: (...a: unknown[]) => finalizarSesionSala(...a),
  abandonarSala: (...a: unknown[]) => abandonarSala(...a),
}));

// Aislamos los hijos ya cubiertos en sus propios tests
vi.mock('@/components/salas/PomodoroTimer', () => ({
  default: ({
    salaId,
    esAdmin,
    nombreAdmin,
  }: {
    salaId: string;
    esAdmin: boolean;
    nombreAdmin: string;
  }) => (
    <div data-testid="pomodoro-mock" data-admin={nombreAdmin}>
      {`${salaId}-${esAdmin ? 'admin' : 'miembro'}`}
    </div>
  ),
}));

vi.mock('@/components/salas/ReproductorMusica', () => ({
  default: () => <div data-testid="musica-mock" />,
}));

vi.mock('@/components/salas/ChatSala', () => ({
  default: ({ salaId }: { salaId: string }) => <div data-testid="chat-mock">{salaId}</div>,
}));

vi.mock('@/components/salas/PanelFicheros', () => ({
  default: () => <div data-testid="panel-ficheros" />,
}));

vi.mock('@/components/salas/ModalSalidaSala', () => ({
  default: ({
    nombreUsuario,
    nombreSala,
    resumen,
    errorGuardado,
  }: {
    nombreUsuario: string;
    nombreSala: string;
    resumen: { minutos: number } | null;
    errorGuardado?: string | null;
  }) => (
    <div data-testid="modal-salida">
      <span>{nombreUsuario}</span>
      <span>{nombreSala}</span>
      <span>{resumen ? `min:${resumen.minutos}` : 'sin-resumen'}</span>
      {errorGuardado && <span>{`error:${errorGuardado}`}</span>}
    </div>
  ),
}));

let onPresenceSync: (() => void) | null = null;
let onParticipantesChange: (() => void) | null = null;
const presenceStateMock = vi.fn();
const rpcMock = vi.fn();
const getSessionMock = vi.fn();
const setAuthMock = vi.fn();
const participantesRowsMock = vi.fn();
const perfilAdminMock = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    auth: {
      getSession: (...args: unknown[]) => getSessionMock(...args),
    },
    realtime: {
      setAuth: (...args: unknown[]) => setAuthMock(...args),
    },
    channel: vi.fn(() => {
      const canal = {
        on: vi.fn().mockImplementation((tipo: string, _cfg: unknown, cb: () => void) => {
          if (tipo === 'presence') onPresenceSync = cb;
          if (tipo === 'postgres_changes') onParticipantesChange = cb;
          return canal;
        }),
        subscribe: vi.fn().mockImplementation((cb?: (s: string) => void) => {
          cb?.('SUBSCRIBED');
          return canal;
        }),
        track: vi.fn().mockResolvedValue(undefined),
        presenceState: (...args: unknown[]) => presenceStateMock(...args),
      };
      return canal;
    }),
    removeChannel: vi.fn(),
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (tabla: string) => {
      if (tabla === 'participantes') {
        return {
          select: () => ({
            eq: () => participantesRowsMock(),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => perfilAdminMock(),
          }),
        }),
      };
    },
  })),
}));

import SalaEstudioClient from '@/components/salas/SalaEstudioClient';
import type { PomodoroEstado } from '@/lib/salas/pomodoro-actions';

const salaMock = {
  id: 'sala-1',
  nombre: 'Cálculo II',
  tipo: 'publica',
  limiteUsuarios: 10,
  asignatura: 'Matemáticas',
  asignaturaId: 1,
  creador: 'ana',
};

const pomodoroMock: PomodoroEstado = {
  sala_id: 'sala-1',
  fase: 'estudio',
  ciclo: 0,
  en_marcha: false,
  inicio_ts: null,
  segundos_transcurridos: 0,
  minutos_estudio: 25,
  minutos_descanso_corto: 5,
  minutos_descanso_largo: 15,
};

beforeEach(() => {
  vi.clearAllMocks();
  onPresenceSync = null;
  onParticipantesChange = null;
  presenceStateMock.mockReturnValue({});
  rpcMock.mockResolvedValue({ data: true, error: null });
  getSessionMock.mockResolvedValue({ data: { session: { access_token: 'tok-123' } } });
  participantesRowsMock.mockResolvedValue({ data: [] });
  perfilAdminMock.mockResolvedValue({ data: null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
});

describe('SalaEstudioClient', () => {
  it('registra la entrada al montar, muestra la información de la sala y cierra la sesión al salir', async () => {
    const u = userEvent.setup();
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-99', entrada: '2026-11-19T10:00:00Z' } });
    finalizarSesionSala.mockResolvedValue({
      data: {
        minutos: 30,
        xp_minutos: 30,
        xp_logros: 0,
        xp_ganada: 30,
        xp_anterior: 0,
        xp_total: 30,
        pomodoros: 1,
        companeros: 2,
        nuevos_logros: [],
      },
    });

    render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );

    expect(screen.getByText('Cálculo II')).toBeTruthy();
    expect(screen.getByText('Matemáticas')).toBeTruthy();
    expect(screen.getByTestId('pomodoro-mock').textContent).toBe('sala-1-admin');
    expect(screen.getByTestId('chat-mock').textContent).toBe('sala-1');
    expect(screen.getByTestId('musica-mock')).toBeTruthy();
    await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalledWith('sala-1'));

    await u.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(finalizarSesionSala).toHaveBeenCalledWith('ses-99'));
    const modal = await screen.findByTestId('modal-salida');
    expect(modal.textContent).toContain('Pablo');
    expect(modal.textContent).toContain('min:30');
  });

  it('si falla iniciarSesionSala, muestra error al intentar salir sin llamar a finalizarSesionSala', async () => {
    const u = userEvent.setup();
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    iniciarSesionSala.mockResolvedValue({ error: 'Sin permisos' });

    render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={false}
        pomodoroInicial={pomodoroMock}
      />
    );

    await waitFor(() => expect(consola).toHaveBeenCalledWith('Error en iniciarSesionSala:', 'Sin permisos'));

    await u.click(screen.getByRole('button', { name: 'Salir' }));

    expect(finalizarSesionSala).not.toHaveBeenCalled();
    expect(await screen.findByText('error:No se encontró una sesión activa al entrar')).toBeTruthy();
    consola.mockRestore();
  });

  it('si falla finalizarSesionSala, abre el modal pasando el error de guardado', async () => {
    const u = userEvent.setup();
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-1' } });
    finalizarSesionSala.mockResolvedValue({ error: 'Fallo en BD' });

    render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );

    await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalled());
    await u.click(screen.getByRole('button', { name: 'Salir' }));

    expect(await screen.findByText('error:Fallo en BD')).toBeTruthy();
    expect(consola).toHaveBeenCalledWith('Error en finalizarSesionSala:', 'Fallo en BD');
    consola.mockRestore();
  });

  it('ignora clics repetidos en Salir mientras está cerrando y evita actualizar tras desmontar', async () => {
    const u = userEvent.setup();
    let resolverEntrada: (v: unknown) => void = () => {};
    iniciarSesionSala.mockReturnValueOnce(new Promise((r) => { resolverEntrada = r; }));

    const { unmount } = render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );
    unmount();
    resolverEntrada({ data: { id: 'ses-cancelada' } });

    // Segundo montaje para probar doble clic en Salir
    let resolverSalida: (v: unknown) => void = () => {};
    iniciarSesionSala.mockResolvedValueOnce({ data: { id: 'ses-2' } });
    finalizarSesionSala.mockReturnValueOnce(new Promise((r) => { resolverSalida = r; }));

    render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );

    await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalledTimes(2));
    const botonSalir = screen.getByRole('button', { name: 'Salir' });
    await u.click(botonSalir);
    expect(screen.getByText('Saliendo...')).toBeTruthy();
    await u.click(botonSalir);
    expect(finalizarSesionSala).toHaveBeenCalledTimes(1);

    resolverSalida({ data: { minutos: 5 } });
    expect(await screen.findByTestId('modal-salida')).toBeTruthy();
  });

  it('renderiza iniciales y desbordamiento al recibir sincronización de presencia', async () => {
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-presencia' } });
    presenceStateMock.mockReturnValue({
      'u-1': [{ nombre: 'Ana García' }],
      'u-2': [{ nombre: 'Carlos López' }],
      'u-3': [{ nombre: 'Beatriz' }],
      'u-4': [{ nombre: 'David Martín' }],
    });

    render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={false}
        pomodoroInicial={pomodoroMock}
      />
    );

    await act(async () => {
      onPresenceSync?.();
    });

    // Tres avatares visibles con iniciales
    expect(screen.getByTitle('Ana García').textContent).toBe('AG');
    expect(screen.getByTitle('Carlos López').textContent).toBe('CL');
    expect(screen.getByTitle('Beatriz').textContent).toBe('B');
    // El cuarto no aparece como avatar individual
    expect(screen.queryByTitle('David Martín')).toBeNull();
    // Burbuja de desbordamiento
    expect(screen.getByText('+1')).toBeTruthy();
    // Contador total de participantes
    expect(screen.getByText('4/10')).toBeTruthy();
  });

  it('actualiza el administrador del Pomodoro en tiempo real cuando cambia participantes', async () => {
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-admin-rt' } });

    render(
      <SalaEstudioClient
        sala={salaMock}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={false}
        pomodoroInicial={pomodoroMock}
      />
    );

    const pomodoro = screen.getByTestId('pomodoro-mock');
    expect(pomodoro.textContent).toBe('sala-1-miembro');
    expect(pomodoro.getAttribute('data-admin')).toBe('ana');

    // 1. Otro participante pasa a ser admin
    participantesRowsMock.mockResolvedValueOnce({
      data: [{ perfil_id: 'usuario-2', rol: 'admin' }],
    });
    perfilAdminMock.mockResolvedValueOnce({
      data: { nombre: 'Carlos' },
    });

    await act(async () => {
      onParticipantesChange?.();
    });

    await waitFor(() =>
      expect(screen.getByTestId('pomodoro-mock').getAttribute('data-admin')).toBe('Carlos')
    );
    expect(screen.getByTestId('pomodoro-mock').textContent).toBe('sala-1-miembro');

    // 2. El usuario actual hereda el rol de admin
    participantesRowsMock.mockResolvedValueOnce({
      data: [{ perfil_id: 'usuario-1', rol: 'admin' }],
    });

    await act(async () => {
      onParticipantesChange?.();
    });

    await waitFor(() =>
      expect(screen.getByTestId('pomodoro-mock').textContent).toBe('sala-1-admin')
    );
    expect(screen.getByTestId('pomodoro-mock').getAttribute('data-admin')).toBe('Pablo');
  });

  it('muestra el código de acceso y el botón Copiar solo para admin en sala privada', async () => {
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-1' } });
    const salaPrivada = { ...salaMock, tipo: 'privada', codigoAcceso: 'ABC123' };

    render(
      <SalaEstudioClient
        sala={salaPrivada}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );

    expect(screen.getByText('ABC123')).toBeTruthy();
    expect(screen.getByTitle('Copiar código')).toBeTruthy();
    expect(screen.getByText('Copiar')).toBeTruthy();

    cleanup();

    render(
      <SalaEstudioClient
        sala={salaPrivada}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={false}
        pomodoroInicial={pomodoroMock}
      />
    );

    expect(screen.queryByText('ABC123')).toBeNull();
    expect(screen.queryByTitle('Copiar código')).toBeNull();
  });

  it('al hacer clic en Copiar llama a clipboard.writeText y muestra ✓ Copiado, luego revierte', async () => {
    vi.useFakeTimers();
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-1' } });

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });

    render(
      <SalaEstudioClient
        sala={{ ...salaMock, tipo: 'privada', codigoAcceso: 'ABC123' }}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByTitle('Copiar código'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith('ABC123');
    expect(screen.getByText('✓ Copiado')).toBeTruthy();

    act(() => { vi.advanceTimersByTime(2000); });
    expect(screen.getByText('Copiar')).toBeTruthy();

    vi.useRealTimers();
  });

  it('si clipboard.writeText lanza, el catch silencia el error y el botón no cambia de texto', async () => {
    iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-1' } });

    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });

    render(
      <SalaEstudioClient
        sala={{ ...salaMock, tipo: 'privada', codigoAcceso: 'ABC123' }}
        nombreUsuario="Pablo"
        userId="usuario-1"
        esFavorita={false}
        esAdmin={true}
        pomodoroInicial={pomodoroMock}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByTitle('Copiar código'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('Copiar')).toBeTruthy();
    expect(screen.queryByText('✓ Copiado')).toBeNull();
  });

  describe('cierre de la sesión fuera del modal de salida', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
      vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => vi.unstubAllGlobals());

    const montar = () =>
      render(
        <SalaEstudioClient
          sala={salaMock}
          nombreUsuario="Pablo"
          userId="usuario-1"
          esFavorita={false}
          esAdmin={false}
          pomodoroInicial={pomodoroMock}
        />
      );

    const llamadasFinalizar = () =>
      fetchMock.mock.calls.filter(([url]) => String(url).includes('/finalizar'));

    it('al cerrar la pestaña cierra la sesión con keepalive y solo una vez', async () => {
      iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-7' } });
      montar();
      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalled());
      await act(async () => {});

      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('pagehide'));

      expect(llamadasFinalizar()).toEqual([
        ['/api/sesiones/ses-7/finalizar', { method: 'POST', keepalive: true }],
      ]);
    });

    it('al desmontar (navegar fuera) también cierra la sesión', async () => {
      iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-8' } });
      const { unmount } = montar();
      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalled());
      await act(async () => {});

      unmount();

      expect(llamadasFinalizar()).toHaveLength(1);
      expect(llamadasFinalizar()[0][0]).toBe('/api/sesiones/ses-8/finalizar');
    });

    it('si aún no hay sesión no envía nada', () => {
      iniciarSesionSala.mockReturnValue(new Promise(() => {}));
      const { unmount } = montar();
      window.dispatchEvent(new Event('pagehide'));
      unmount();
      expect(llamadasFinalizar()).toHaveLength(0);
    });

    it('tras salir con el botón no vuelve a cerrar la sesión, y al cerrar la pestaña abandona la sala', async () => {
      const u = userEvent.setup();
      iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-9' } });
      finalizarSesionSala.mockResolvedValue({ data: { minutos: 3 } });
      montar();
      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalled());

      await u.click(screen.getByRole('button', { name: 'Salir' }));
      await screen.findByTestId('modal-salida');

      window.dispatchEvent(new Event('pagehide'));

      expect(llamadasFinalizar()).toHaveLength(0);
      expect(fetchMock).toHaveBeenCalledWith('/api/salas/sala-1/abandonar', {
        method: 'POST',
        keepalive: true,
      });
    });

    it('si el latido dice que la sesión ya estaba cerrada, abre otra', async () => {
      iniciarSesionSala
        .mockResolvedValueOnce({ data: { id: 'ses-vieja' } })
        .mockResolvedValueOnce({ data: { id: 'ses-nueva' } });
      rpcMock.mockResolvedValueOnce({ data: false, error: null });
      montar();
      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalledTimes(1));
      await act(async () => {});

      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });

      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalledTimes(2));
      expect(rpcMock).toHaveBeenCalledWith('latido_sesion', { p_sesion_id: 'ses-vieja' });
      expect(push).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('pagehide'));
      await waitFor(() =>
        expect(llamadasFinalizar()[0][0]).toBe('/api/sesiones/ses-nueva/finalizar')
      );
    });

    it('si ya no está en la sala, vuelve al inicio', async () => {
      const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
      iniciarSesionSala
        .mockResolvedValueOnce({ data: { id: 'ses-vieja' } })
        .mockResolvedValueOnce({ error: 'No estás dentro de esta sala' });
      rpcMock.mockResolvedValueOnce({ data: false, error: null });
      montar();
      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalledTimes(1));
      await act(async () => {});

      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });

      await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
      consola.mockRestore();
    });

    it('registra el error si falla el latido', async () => {
      const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
      iniciarSesionSala.mockResolvedValue({ data: { id: 'ses-1' } });
      rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'red' } });
      montar();
      await waitFor(() => expect(iniciarSesionSala).toHaveBeenCalled());
      await act(async () => {});

      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });

      await waitFor(() =>
        expect(consola).toHaveBeenCalledWith('Error en latido_sesion:', { message: 'red' })
      );
      expect(iniciarSesionSala).toHaveBeenCalledTimes(1);
      consola.mockRestore();
    });
  });
});