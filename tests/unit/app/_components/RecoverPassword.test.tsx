// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const solicitarRecuperacion = vi.fn();
const verificarCodigoRecuperacion = vi.fn();
const cambiarContrasena = vi.fn();
vi.mock('@/lib/auth/login/recuperar-actions', () => ({
  solicitarRecuperacion: (...a: unknown[]) => solicitarRecuperacion(...a),
  verificarCodigoRecuperacion: (...a: unknown[]) => verificarCodigoRecuperacion(...a),
  cambiarContrasena: (...a: unknown[]) => cambiarContrasena(...a),
}));

import RecoverPassword from '@/app/_components/RecoverPassword';

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Usuario = ReturnType<typeof userEvent.setup>;

const montar = (setVista = vi.fn()) => {
  const r = render(<RecoverPassword setVista={setVista} />);
  return { ...r, setVista };
};
const enviarCodigo = () => screen.getByRole('button', { name: /enviar código|enviando/i }) as HTMLButtonElement;
const verificar = () => screen.getByRole('button', { name: /verificar|comprobando/i }) as HTMLButtonElement;
const guardar = () => screen.getByRole('button', { name: /guardar y entrar|guardando/i }) as HTMLButtonElement;
const reenviar = () => screen.getByRole('button', { name: /reenviar código/i }) as HTMLButtonElement;

async function pasarACodigo(u: Usuario, correo = 'ana@ull.es') {
  solicitarRecuperacion.mockResolvedValue({ ok: true });
  await u.type(screen.getByLabelText('Correo institucional'), correo);
  await u.click(enviarCodigo());
  await screen.findByText('Revisa tu correo');
}

async function pasarAPassword(u: Usuario) {
  await pasarACodigo(u);
  verificarCodigoRecuperacion.mockResolvedValue({ ok: true });
  await u.type(screen.getByLabelText('Código de verificación'), '123456');
  await u.click(verificar());
  await screen.findByText('Crea tu nueva contraseña');
}

describe('RecoverPassword: fase 1, pedir el correo', () => {
  it('al abrirse no hay errores y el botón está desactivado', () => {
    montar();
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
    expect(screen.queryByText('Introduce un correo válido')).toBeNull();
    expect(enviarCodigo().disabled).toBe(true);
  });

  it('un correo sin @ muestra el error; con @ se activa el botón', async () => {
    const u = userEvent.setup();
    montar();
    await u.type(screen.getByLabelText('Correo institucional'), 'ana');
    expect(screen.getByText('Introduce un correo válido')).toBeTruthy();
    expect(enviarCodigo().disabled).toBe(true);
    await u.type(screen.getByLabelText('Correo institucional'), '@ull.es');
    expect(screen.queryByText('Introduce un correo válido')).toBeNull();
    expect(enviarCodigo().disabled).toBe(false);
  });

  it('«Volver a iniciar sesión» vuelve al login', async () => {
    const u = userEvent.setup();
    const { setVista } = montar();
    await u.click(screen.getByRole('button', { name: 'Volver a iniciar sesión' }));
    expect(setVista).toHaveBeenCalledWith('login');
  });

  it('envía el correo a solicitarRecuperacion y pasa a la fase del código', async () => {
    const u = userEvent.setup();
    montar();
    await pasarACodigo(u);
    expect((solicitarRecuperacion.mock.calls[0][0] as FormData).get('email')).toBe('ana@ull.es');
    expect(screen.getByText('ana@ull.es')).toBeTruthy();
  });

  it('si el servidor devuelve un error lo muestra y se queda en la fase 1', async () => {
    const u = userEvent.setup();
    solicitarRecuperacion.mockResolvedValue({ error: 'Demasiados intentos.' });
    montar();
    await u.type(screen.getByLabelText('Correo institucional'), 'ana@ull.es');
    await u.click(enviarCodigo());
    expect((await screen.findByRole('alert')).textContent).toBe('Demasiados intentos.');
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
  });

  it('mientras envía muestra «Enviando…» y deshabilita el botón', async () => {
    const u = userEvent.setup();
    let resolver: (v: unknown) => void = () => {};
    solicitarRecuperacion.mockReturnValue(new Promise((r) => { resolver = r; }));
    montar();
    await u.type(screen.getByLabelText('Correo institucional'), 'ana@ull.es');
    await u.click(enviarCodigo());
    expect(((await screen.findByRole('button', { name: 'Enviando…' })) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { resolver({ error: 'Fallo' }); });
    expect(await screen.findByText('Fallo')).toBeTruthy();
  });
});

describe('RecoverPassword: fase 2, el código', () => {
  it('el botón solo se activa cuando hay algo escrito en el código', async () => {
    const u = userEvent.setup();
    montar();
    await pasarACodigo(u);
    expect(verificar().disabled).toBe(true);
    await u.type(screen.getByLabelText('Código de verificación'), '123');
    expect(verificar().disabled).toBe(false);
    await u.clear(screen.getByLabelText('Código de verificación'));
    expect(verificar().disabled).toBe(true);
  });

  it('envía correo y código a verificarCodigoRecuperacion y pasa a la fase de contraseña', async () => {
    const u = userEvent.setup();
    montar();
    await pasarAPassword(u);
    const datos = verificarCodigoRecuperacion.mock.calls[0][0] as FormData;
    expect(datos.get('email')).toBe('ana@ull.es');
    expect(datos.get('token')).toBe('123456');
  });

  it('un código incorrecto muestra el error y no avanza', async () => {
    const u = userEvent.setup();
    montar();
    await pasarACodigo(u);
    verificarCodigoRecuperacion.mockResolvedValue({ error: 'Código incorrecto o caducado.' });
    await u.type(screen.getByLabelText('Código de verificación'), '000000');
    await u.click(verificar());
    expect((await screen.findByRole('alert')).textContent).toBe('Código incorrecto o caducado.');
    expect(screen.getByText('Revisa tu correo')).toBeTruthy();
  });

  it('mientras verifica muestra «Comprobando…» y deshabilita el botón', async () => {
    const u = userEvent.setup();
    montar();
    await pasarACodigo(u);
    let resolver: (v: unknown) => void = () => {};
    verificarCodigoRecuperacion.mockReturnValue(new Promise((r) => { resolver = r; }));
    await u.type(screen.getByLabelText('Código de verificación'), '123456');
    await u.click(verificar());
    expect(((await screen.findByRole('button', { name: 'Comprobando…' })) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { resolver({ error: 'Fallo' }); });
    expect(await screen.findByText('Fallo')).toBeTruthy();
  });

  it('«Usar otro correo» vuelve a la fase 1 conservando lo escrito', async () => {
    const u = userEvent.setup();
    montar();
    await pasarACodigo(u);
    await u.click(screen.getByRole('button', { name: 'Usar otro correo' }));
    expect(screen.getByText('Recupera tu contraseña')).toBeTruthy();
    expect((screen.getByLabelText('Correo institucional') as HTMLInputElement).value).toBe('ana@ull.es');
  });

  it('«Volver a iniciar sesión» vuelve al login', async () => {
    const u = userEvent.setup();
    const { setVista } = montar();
    await pasarACodigo(u);
    await u.click(screen.getByRole('button', { name: 'Volver a iniciar sesión' }));
    expect(setVista).toHaveBeenCalledWith('login');
  });
});

describe('RecoverPassword: reenvío del código', () => {
  const llegarACodigoConRelojFalso = async () => {
    vi.useFakeTimers();
    montar();
    solicitarRecuperacion.mockResolvedValue({ ok: true });
    fireEvent.change(screen.getByLabelText('Correo institucional'), { target: { value: 'ana@ull.es' } });
    fireEvent.click(enviarCodigo());
    await act(async () => { await Promise.resolve(); });
  };
  const avanzar = (s: number) => { for (let i = 0; i < s; i++) act(() => { vi.advanceTimersByTime(1000); }); };

  it('tras pedir el código el reenvío está bloqueado 60 s y luego se activa', async () => {
    await llegarACodigoConRelojFalso();
    expect(reenviar().textContent).toBe('Reenviar código (60 s)');
    expect(reenviar().disabled).toBe(true);
    avanzar(1);
    expect(reenviar().textContent).toBe('Reenviar código (59 s)');
    avanzar(59);
    expect(reenviar().textContent).toBe('Reenviar código');
    expect(reenviar().disabled).toBe(false);
  });

  it('al reenviar vuelve a pedir el código, avisa y reinicia la cuenta atrás', async () => {
    await llegarACodigoConRelojFalso();
    avanzar(60);
    fireEvent.click(reenviar());
    await act(async () => { await Promise.resolve(); });
    expect(solicitarRecuperacion).toHaveBeenCalledTimes(2);
    expect((solicitarRecuperacion.mock.calls[1][0] as FormData).get('email')).toBe('ana@ull.es');
    expect(screen.getByText('Te hemos enviado otro código.')).toBeTruthy();
    expect(reenviar().textContent).toBe('Reenviar código (60 s)');
  });

  it('si el reenvío falla muestra el error y no reinicia la cuenta atrás', async () => {
    await llegarACodigoConRelojFalso();
    avanzar(60);
    solicitarRecuperacion.mockResolvedValue({ error: 'Espera un poco.' });
    fireEvent.click(reenviar());
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByRole('alert').textContent).toBe('Espera un poco.');
    expect(screen.queryByText('Te hemos enviado otro código.')).toBeNull();
    expect(reenviar().textContent).toBe('Reenviar código');
  });
});

describe('RecoverPassword: fase 3, nueva contraseña', () => {
  it('al llegar el botón está desactivado y no hay errores', async () => {
    const u = userEvent.setup();
    const { container } = montar();
    await pasarAPassword(u);
    expect(guardar().disabled).toBe(true);
    expect(screen.queryByText('Mínimo 8 caracteres', { selector: 'p' })).toBeNull();
    expect(container.querySelectorAll('input[type="password"]')).toHaveLength(2);
  });

  it('avisa de contraseña corta y de que no coinciden; se activa cuando todo es correcto', async () => {
    const u = userEvent.setup();
    montar();
    await pasarAPassword(u);
    await u.type(screen.getByLabelText('Contraseña nueva'), 'corta');
    expect(screen.getByText('Mínimo 8 caracteres', { selector: 'p' })).toBeTruthy();
    await u.type(screen.getByLabelText('Repite la contraseña'), 'otra');
    expect(screen.getByText('Las contraseñas no coinciden')).toBeTruthy();
    expect(guardar().disabled).toBe(true);

    await u.clear(screen.getByLabelText('Contraseña nueva'));
    await u.type(screen.getByLabelText('Contraseña nueva'), 'nuevaClave1');
    await u.clear(screen.getByLabelText('Repite la contraseña'));
    await u.type(screen.getByLabelText('Repite la contraseña'), 'nuevaClave1');
    expect(screen.queryByText('Mínimo 8 caracteres', { selector: 'p' })).toBeNull();
    expect(screen.queryByText('Las contraseñas no coinciden')).toBeNull();
    expect(guardar().disabled).toBe(false);
  });

  it('con 8 caracteres pero sin confirmar, el botón sigue desactivado', async () => {
    const u = userEvent.setup();
    montar();
    await pasarAPassword(u);
    await u.type(screen.getByLabelText('Contraseña nueva'), 'nuevaClave1');
    expect(guardar().disabled).toBe(true);
  });

  it('el ojo muestra u oculta las dos contraseñas a la vez', async () => {
    const u = userEvent.setup();
    const { container } = montar();
    await pasarAPassword(u);
    const nueva = screen.getByLabelText('Contraseña nueva') as HTMLInputElement;
    const repite = screen.getByLabelText('Repite la contraseña') as HTMLInputElement;
    await u.click(container.querySelector('svg.lucide-eye-off')!.closest('button')!);
    expect(nueva.type).toBe('text');
    expect(repite.type).toBe('text');
    await u.click(container.querySelector('svg.lucide-eye')!.closest('button')!);
    expect(nueva.type).toBe('password');
    expect(repite.type).toBe('password');
  });

  it('envía la contraseña y su confirmación a cambiarContrasena', async () => {
    const u = userEvent.setup();
    cambiarContrasena.mockResolvedValue({ ok: true });
    montar();
    await pasarAPassword(u);
    await u.type(screen.getByLabelText('Contraseña nueva'), 'nuevaClave1');
    await u.type(screen.getByLabelText('Repite la contraseña'), 'nuevaClave1');
    await u.click(guardar());
    await waitFor(() => expect(cambiarContrasena).toHaveBeenCalledTimes(1));
    const datos = cambiarContrasena.mock.calls[0][0] as FormData;
    expect(datos.get('password')).toBe('nuevaClave1');
    expect(datos.get('confirmacion')).toBe('nuevaClave1');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('muestra el error del servidor', async () => {
    const u = userEvent.setup();
    cambiarContrasena.mockResolvedValue({ error: 'La sesión de recuperación ha caducado.' });
    montar();
    await pasarAPassword(u);
    await u.type(screen.getByLabelText('Contraseña nueva'), 'nuevaClave1');
    await u.type(screen.getByLabelText('Repite la contraseña'), 'nuevaClave1');
    await u.click(guardar());
    expect((await screen.findByRole('alert')).textContent).toBe('La sesión de recuperación ha caducado.');
  });

  it('mientras guarda muestra «Guardando…» y deshabilita el botón', async () => {
    const u = userEvent.setup();
    let resolver: (v: unknown) => void = () => {};
    cambiarContrasena.mockReturnValue(new Promise((r) => { resolver = r; }));
    montar();
    await pasarAPassword(u);
    await u.type(screen.getByLabelText('Contraseña nueva'), 'nuevaClave1');
    await u.type(screen.getByLabelText('Repite la contraseña'), 'nuevaClave1');
    await u.click(guardar());
    expect(((await screen.findByRole('button', { name: 'Guardando…' })) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { resolver({ error: 'Fallo' }); });
    expect(await screen.findByText('Fallo')).toBeTruthy();
  });
});
