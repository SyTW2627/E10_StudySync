// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const iniciarPomodoro = vi.fn();
const pausarPomodoro = vi.fn();
const saltarFasePomodoro = vi.fn();

vi.mock('@/lib/salas/pomodoro-actions', () => ({
  iniciarPomodoro: (...a: unknown[]) => iniciarPomodoro(...a),
  pausarPomodoro: (...a: unknown[]) => pausarPomodoro(...a),
  saltarFasePomodoro: (...a: unknown[]) => saltarFasePomodoro(...a),
}));

let onRealtimeUpdate: ((payload: { new: unknown }) => void) | null = null;
let onSubscribeStatus: ((status: string, err?: unknown) => void) | null = null;

const getSession = vi.fn();
const setAuth = vi.fn();
const single = vi.fn();
const removeChannel = vi.fn();
const subscribe = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getSession },
    realtime: { setAuth },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({ single })),
      })),
    })),
    channel: vi.fn(() => {
      const ch = {
        on: vi.fn((_ev: string, _cfg: unknown, cb: (p: { new: unknown }) => void) => {
          onRealtimeUpdate = cb;
          return ch;
        }),
        subscribe: subscribe.mockImplementation((cb?: (status: string, err?: unknown) => void) => {
          onSubscribeStatus = cb ?? null;
          return ch;
        }),
      };
      return ch;
    }),
    removeChannel,
  }),
}));

import PomodoroTimer from '@/components/salas/PomodoroTimer';
import type { PomodoroEstado } from '@/lib/salas/pomodoro-actions';

const estadoBase: PomodoroEstado = {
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
  onRealtimeUpdate = null;
  onSubscribeStatus = null;
  getSession.mockResolvedValue({ data: { session: { access_token: 'jwt-test' } } });
  single.mockResolvedValue({ data: null, error: null });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('PomodoroTimer', () => {
  it('muestra la fase, el tiempo restante y el bloque según el estado inicial', () => {
    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );

    expect(screen.getByText('Estudio')).toBeTruthy();
    expect(screen.getByText('25:00')).toBeTruthy();
    expect(screen.getByText('Bloque 1 de 4')).toBeTruthy();
    expect(screen.getByText(/Solo @ana \(admin\)/)).toBeTruthy();

    cleanup();
    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={{ ...estadoBase, fase: 'descanso_corto', ciclo: 2 }}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );
    expect(screen.getByText('Descanso corto')).toBeTruthy();
    expect(screen.getByText('05:00')).toBeTruthy();
    expect(screen.getByText('Bloque 3 de 4')).toBeTruthy();

    cleanup();
    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={{ ...estadoBase, fase: 'descanso_largo', ciclo: 3 }}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );
    expect(screen.getByText('Descanso largo')).toBeTruthy();
    expect(screen.getByText('15:00')).toBeTruthy();
    expect(screen.getByText('Bloque 4 de 4')).toBeTruthy();
  });

  it('deshabilita los botones para usuarios que no son admin', () => {
    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={false}
        nombreAdmin="ana"
      />
    );

    expect((screen.getByRole('button', { name: /Iniciar/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTitle('Saltar fase') as HTMLButtonElement).disabled).toBe(true);
  });

  it('permite al admin iniciar, pausar y saltar fase actualizando el reloj', async () => {
    const u = userEvent.setup();
    const ahoraIso = new Date().toISOString();

    iniciarPomodoro.mockResolvedValueOnce({
      data: { ...estadoBase, en_marcha: true, inicio_ts: ahoraIso },
    });
    pausarPomodoro.mockResolvedValueOnce({
      data: { ...estadoBase, en_marcha: false, inicio_ts: null, segundos_transcurridos: 60 },
    });
    saltarFasePomodoro.mockResolvedValueOnce({
      data: { ...estadoBase, fase: 'descanso_corto', en_marcha: false, segundos_transcurridos: 0 },
    });

    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );

    await u.click(screen.getByRole('button', { name: /Iniciar/ }));
    await waitFor(() => expect(iniciarPomodoro).toHaveBeenCalledWith('sala-1'));
    expect(screen.getByRole('button', { name: /Pausar/ })).toBeTruthy();

    await u.click(screen.getByRole('button', { name: /Pausar/ }));
    await waitFor(() => expect(pausarPomodoro).toHaveBeenCalledWith('sala-1'));
    expect(screen.getByText('24:00')).toBeTruthy();

    await u.click(screen.getByTitle('Saltar fase'));
    await waitFor(() => expect(saltarFasePomodoro).toHaveBeenCalledWith('sala-1'));
    expect(screen.getByText('Descanso corto')).toBeTruthy();
    expect(screen.getByText('05:00')).toBeTruthy();
  });

  it('muestra el mensaje de error si falla iniciar/pausar o saltar fase', async () => {
    const u = userEvent.setup();
    iniciarPomodoro.mockResolvedValueOnce({ error: 'No eres administrador' });
    saltarFasePomodoro.mockResolvedValueOnce({ error: 'Error al saltar' });

    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );

    await u.click(screen.getByRole('button', { name: /Iniciar/ }));
    expect(await screen.findByText('No eres administrador')).toBeTruthy();

    await u.click(screen.getByTitle('Saltar fase'));
    expect(await screen.findByText('Error al saltar')).toBeTruthy();
  });

  it('autentica el socket, sincroniza cambios por Supabase Realtime y limpia el canal al desmontar', async () => {
    const { unmount } = render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={false}
        nombreAdmin="ana"
      />
    );

    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    expect(setAuth).toHaveBeenCalledWith('jwt-test');
    expect(onRealtimeUpdate).toBeTruthy();

    act(() => {
      onRealtimeUpdate?.({
        new: {
          ...estadoBase,
          fase: 'descanso_largo',
          ciclo: 3,
          segundos_transcurridos: 120,
        },
      });
    });

    expect(screen.getByText('Descanso largo')).toBeTruthy();
    expect(screen.getByText('13:00')).toBeTruthy();

    unmount();
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });

  it('resincroniza desde BD al pasar a SUBSCRIBED y al volver a la pestaña, y registra errores de canal', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    single
      .mockResolvedValueOnce({
        data: { ...estadoBase, segundos_transcurridos: 180 },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { ...estadoBase, fase: 'descanso_corto', segundos_transcurridos: 60 },
        error: null,
      });

    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={false}
        nombreAdmin="ana"
      />
    );

    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    await act(async () => {
      onSubscribeStatus?.('SUBSCRIBED');
    });
    expect(await screen.findByText('22:00')).toBeTruthy();

    act(() => {
      onSubscribeStatus?.('CHANNEL_ERROR', { message: 'fallo' });
    });
    expect(consola).toHaveBeenCalledWith(
      '[PomodoroRealtime] Error de suscripción:',
      'CHANNEL_ERROR',
      { message: 'fallo' }
    );

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText('Descanso corto')).toBeTruthy();
    expect(screen.getByText('04:00')).toBeTruthy();

    consola.mockRestore();
  });

  it('no abre el canal si el componente se desmonta antes de obtener la sesión', async () => {
    let resolverSesion: (v: unknown) => void = () => {};
    getSession.mockReturnValueOnce(new Promise((r) => { resolverSesion = r; }));

    const { unmount } = render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={false}
        nombreAdmin="ana"
      />
    );

    unmount();
    await act(async () => {
      resolverSesion({ data: { session: { access_token: 'tarde' } } });
    });

    expect(setAuth).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });

  it('descuenta segundos en marcha y salta de fase automáticamente al llegar a 00:00 (solo admin)', async () => {
    vi.useFakeTimers();
    const baseTime = new Date('2026-11-19T12:00:00Z');
    vi.setSystemTime(baseTime);

    saltarFasePomodoro.mockResolvedValue({
      data: {
        ...estadoBase,
        fase: 'descanso_corto',
        en_marcha: false,
        inicio_ts: null,
        segundos_transcurridos: 0,
      },
    });

    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={{
          ...estadoBase,
          en_marcha: true,
          inicio_ts: baseTime.toISOString(),
          segundos_transcurridos: 25 * 60 - 2, // quedan 2 segundos
        }}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );

    expect(screen.getByText('00:02')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('00:01')).toBeTruthy();
    expect(saltarFasePomodoro).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(saltarFasePomodoro).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Descanso corto')).toBeTruthy();
    expect(screen.getByText('05:00')).toBeTruthy();
  });

  it('evita llamadas duplicadas mientras una petición está en curso', async () => {
    let resolver: (v: unknown) => void = () => {};
    iniciarPomodoro.mockReturnValue(new Promise((r) => { resolver = r; }));

    render(
      <PomodoroTimer
        salaId="sala-1"
        pomodoroInicial={estadoBase}
        esAdmin={true}
        nombreAdmin="ana"
      />
    );

    const boton = screen.getByRole('button', { name: /Iniciar/ });
    fireEvent.click(boton);
    fireEvent.click(boton);

    expect(iniciarPomodoro).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolver({ data: { ...estadoBase, en_marcha: true, inicio_ts: new Date().toISOString() } });
    });
  });
});