// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const verificarCodigo = vi.fn();
const reenviarCodigo = vi.fn();
vi.mock('@/lib/auth/registro/register2-actions', () => ({
  verificarCodigo: (...a: unknown[]) => verificarCodigo(...a),
  reenviarCodigo: (...a: unknown[]) => reenviarCodigo(...a),
}));

import RegisterStep2 from '@/app/_components/RegisterStep2';

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const montar = (props = {}) =>
  render(<RegisterStep2 email="ana@ull.es" setVista={vi.fn()} solicitaProfesor={false} {...props} />);
const boton = () => screen.getByRole('button', { name: /reenviar código/i }) as HTMLButtonElement;
const avanzar = (s: number) => { for (let i = 0; i < s; i++) act(() => { vi.advanceTimersByTime(1000); }); };

describe('RegisterStep2: cabecera', () => {
  it('muestra el paso, el correo al que se envió el código y no avisa de nada al empezar', () => {
    montar();
    expect(screen.getByText('Paso 2 de 3')).toBeTruthy();
    expect(screen.getByText('ana@ull.es')).toBeTruthy();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('«Usar otro correo» vuelve al paso 1', async () => {
    const u = userEvent.setup();
    const setVista = vi.fn();
    montar({ setVista });
    await u.click(screen.getByRole('button', { name: 'Usar otro correo' }));
    expect(setVista).toHaveBeenCalledWith('registro-1');
  });
});

describe('RegisterStep2: reenvío del código', () => {
  it('empieza bloqueado con la cuenta atrás y se activa a los 60 segundos', () => {
    vi.useFakeTimers();
    montar();
    expect(boton().textContent).toBe('Reenviar código (60 s)');
    expect(boton().disabled).toBe(true);
    avanzar(1);
    expect(boton().textContent).toBe('Reenviar código (59 s)');
    avanzar(59);
    expect(boton().textContent).toBe('Reenviar código');
    expect(boton().disabled).toBe(false);
  });

  it('al reenviar llama a la acción con el correo, avisa y reinicia la cuenta atrás', async () => {
    vi.useFakeTimers();
    reenviarCodigo.mockResolvedValue({ ok: true });
    montar();
    avanzar(60);
    fireEvent.click(boton());
    await act(async () => { await Promise.resolve(); });
    expect(reenviarCodigo).toHaveBeenCalledTimes(1);
    expect((reenviarCodigo.mock.calls[0][0] as FormData).get('email')).toBe('ana@ull.es');
    expect(screen.getByText('Te hemos enviado otro código.')).toBeTruthy();
    expect(boton().textContent).toBe('Reenviar código (60 s)');
    expect(boton().disabled).toBe(true);
  });

  it('si el reenvío falla muestra el error y no reinicia la cuenta atrás', async () => {
    vi.useFakeTimers();
    reenviarCodigo.mockResolvedValue({ error: 'Demasiados intentos.' });
    montar();
    avanzar(60);
    fireEvent.click(boton());
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText('Demasiados intentos.')).toBeTruthy();
    expect(screen.queryByText('Te hemos enviado otro código.')).toBeNull();
    expect(boton().textContent).toBe('Reenviar código');
  });
});

describe('RegisterStep2: verificación', () => {
  it('muestra «Comprobando…» y desactiva el botón mientras verifica', async () => {
    const u = userEvent.setup();
    let resolver: (v: unknown) => void = () => {};
    verificarCodigo.mockReturnValue(new Promise((r) => { resolver = r; }));
    montar();
    await u.type(screen.getByLabelText('Código de verificación'), '123456');
    await u.click(screen.getByRole('button', { name: /verificar/i }));
    const enCurso = (await screen.findByRole('button', { name: 'Comprobando…' })) as HTMLButtonElement;
    expect(enCurso.disabled).toBe(true);
    await act(async () => { resolver({ error: 'Código incorrecto' }); });
    expect(await screen.findByText('Código incorrecto')).toBeTruthy();
    await waitFor(() => expect((screen.getByRole('button', { name: /verificar/i }) as HTMLButtonElement).disabled).toBe(false));
  });

  it('funciona aunque la página no pase onAviso', async () => {
    const u = userEvent.setup();
    verificarCodigo.mockResolvedValue({ ok: true, aviso: 'Aviso' });
    const setVista = vi.fn();
    montar({ setVista });
    await u.type(screen.getByLabelText('Código de verificación'), '123456');
    await u.click(screen.getByRole('button', { name: /verificar/i }));
    await waitFor(() => expect(setVista).toHaveBeenCalledWith('registro-3'));
  });
});
