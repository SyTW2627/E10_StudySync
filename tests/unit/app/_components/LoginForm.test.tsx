// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const iniciarSesion = vi.fn();
vi.mock('@/lib/auth/login/session-actions', () => ({ iniciarSesion: (...a: unknown[]) => iniciarSesion(...a) }));

import LoginForm from '@/app/_components/LoginForm';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const entrar = () => screen.getByRole('button', { name: /iniciar sesión|comprobando/i }) as HTMLButtonElement;

async function rellenar(u: ReturnType<typeof userEvent.setup>, correo = 'ana@ull.es', password = 'secreto') {
  await u.type(screen.getByLabelText('Correo institucional'), correo);
  await u.type(screen.getByLabelText('Contraseña'), password);
}

describe('LoginForm: validación en vivo', () => {
  it('al abrirse no hay errores y el botón está desactivado', () => {
    render(<LoginForm setVista={vi.fn()} />);
    expect(screen.queryByText(/Introduce un correo válido/)).toBeNull();
    expect(entrar().disabled).toBe(true);
  });

  it('un correo sin @ muestra el error y lo quita al corregirlo', async () => {
    const u = userEvent.setup();
    render(<LoginForm setVista={vi.fn()} />);
    await u.type(screen.getByLabelText('Correo institucional'), 'ana');
    expect(screen.getByText('Introduce un correo válido (ej: @ull.edu.es)')).toBeTruthy();
    expect(screen.getByLabelText('Correo institucional').className).toContain('focus-visible:ring-destructive');
    await u.type(screen.getByLabelText('Correo institucional'), '@ull.es');
    expect(screen.queryByText(/Introduce un correo válido/)).toBeNull();
    expect(screen.getByLabelText('Correo institucional').className).not.toContain('focus-visible:ring-destructive');
  });

  it('el botón solo se activa con correo válido y contraseña escrita', async () => {
    const u = userEvent.setup();
    render(<LoginForm setVista={vi.fn()} />);
    await u.type(screen.getByLabelText('Correo institucional'), 'ana@ull.es');
    expect(entrar().disabled).toBe(true);
    await u.type(screen.getByLabelText('Contraseña'), 'x');
    expect(entrar().disabled).toBe(false);
  });
});

describe('LoginForm: contraseña y navegación', () => {
  it('el ojo alterna la visibilidad de la contraseña', async () => {
    const u = userEvent.setup();
    const { container } = render(<LoginForm setVista={vi.fn()} />);
    const campo = screen.getByLabelText('Contraseña') as HTMLInputElement;
    expect(campo.type).toBe('password');
    await u.click(container.querySelector('svg.lucide-eye-off')!.closest('button')!);
    expect(campo.type).toBe('text');
    await u.click(container.querySelector('svg.lucide-eye')!.closest('button')!);
    expect(campo.type).toBe('password');
  });

  it('«¿Olvidaste tu contraseña?» lleva a la vista de recuperar', async () => {
    const u = userEvent.setup();
    const setVista = vi.fn();
    render(<LoginForm setVista={setVista} />);
    await u.click(screen.getByRole('button', { name: '¿Olvidaste tu contraseña?' }));
    expect(setVista).toHaveBeenCalledWith('recuperar');
  });
});

describe('LoginForm: envío', () => {
  it('envía correo y contraseña a iniciarSesion', async () => {
    const u = userEvent.setup();
    iniciarSesion.mockResolvedValue({ ok: true });
    render(<LoginForm setVista={vi.fn()} />);
    await rellenar(u);
    await u.click(entrar());
    await waitFor(() => expect(iniciarSesion).toHaveBeenCalledTimes(1));
    const datos = iniciarSesion.mock.calls[0][0] as FormData;
    expect(datos.get('email')).toBe('ana@ull.es');
    expect(datos.get('password')).toBe('secreto');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('muestra el error del servidor (credenciales incorrectas)', async () => {
    const u = userEvent.setup();
    iniciarSesion.mockResolvedValue({ error: 'Correo o contraseña incorrectos.' });
    render(<LoginForm setVista={vi.fn()} />);
    await rellenar(u);
    await u.click(entrar());
    expect((await screen.findByRole('alert')).textContent).toBe('Correo o contraseña incorrectos.');
  });

  it('mientras comprueba las credenciales muestra el texto de espera y deshabilita el botón', async () => {
    const u = userEvent.setup();
    let resolver: (v: unknown) => void = () => {};
    iniciarSesion.mockReturnValue(new Promise((r) => { resolver = r; }));
    render(<LoginForm setVista={vi.fn()} />);
    await rellenar(u);
    await u.click(entrar());
    const enCurso = (await screen.findByRole('button', { name: 'Comprobando credenciales…' })) as HTMLButtonElement;
    expect(enCurso.disabled).toBe(true);
    await act(async () => { resolver({ error: 'Fallo' }); });
    expect(await screen.findByText('Fallo')).toBeTruthy();
    expect(entrar().textContent).toBe('Iniciar sesión →');
  });
});
