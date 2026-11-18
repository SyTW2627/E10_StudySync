// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

const solicitarSerProfesor = vi.fn();
vi.mock('@/lib/auth/registro/solicitud-profesor-actions', () => ({
  solicitarSerProfesor: (...a: unknown[]) => solicitarSerProfesor(...a),
}));

import BotonSolicitar from '@/app/testprofe/BotonSolicitar';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const boton = () => screen.getByRole('button') as HTMLButtonElement;

describe('BotonSolicitar', () => {
  it('al principio muestra el botón activo y ningún mensaje', () => {
    render(<BotonSolicitar />);
    expect(boton().textContent).toBe('Solicitar ser profesor');
    expect(boton().disabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('muestra «Enviando…» y desactiva el botón mientras se procesa la solicitud', async () => {
    const u = userEvent.setup();
    let resolver: (v: unknown) => void = () => {};
    solicitarSerProfesor.mockReturnValue(new Promise((r) => { resolver = r; }));
    render(<BotonSolicitar />);
    await u.click(boton());
    expect(((await screen.findByRole('button', { name: 'Enviando…' })) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { resolver({ ok: true }); });
    expect(await screen.findByRole('button', { name: 'Solicitar ser profesor' })).toBeTruthy();
  });

  it('solicitud correcta sin aviso: refresca la lista y muestra «Solicitud enviada.»', async () => {
    const u = userEvent.setup();
    solicitarSerProfesor.mockResolvedValue({ ok: true });
    render(<BotonSolicitar />);
    await u.click(boton());
    expect((await screen.findByRole('status')).textContent).toBe('Hecho. Solicitud enviada.');
    expect(solicitarSerProfesor).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('solicitud correcta con aviso: muestra el aviso del servidor', async () => {
    const u = userEvent.setup();
    solicitarSerProfesor.mockResolvedValue({ ok: true, aviso: 'Ya tenías una solicitud pendiente.' });
    render(<BotonSolicitar />);
    await u.click(boton());
    expect((await screen.findByRole('status')).textContent).toBe('Hecho. Ya tenías una solicitud pendiente.');
  });

  it('si falla muestra el error, también refresca y no dice «Hecho»', async () => {
    const u = userEvent.setup();
    solicitarSerProfesor.mockResolvedValue({ error: 'No tienes sesión.' });
    render(<BotonSolicitar />);
    await u.click(boton());
    expect((await screen.findByRole('alert')).textContent).toBe('Error: No tienes sesión.');
    expect(screen.queryByRole('status')).toBeNull();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
