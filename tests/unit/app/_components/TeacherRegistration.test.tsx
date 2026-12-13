// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const registrar = vi.fn();
vi.mock('@/lib/auth/registro/register1-actions', () => ({ registrar: (...a: unknown[]) => registrar(...a) }));
const verificarCodigo = vi.fn();
vi.mock('@/lib/auth/registro/register2-actions', () => ({
  verificarCodigo: (...a: unknown[]) => verificarCodigo(...a),
  reenviarCodigo: vi.fn(),
}));
vi.mock('lucide-react', () => ({ Eye: () => null, EyeOff: () => null }));

import RegisterStep1 from '@/app/_components/RegisterStep1';
import RegisterStep2 from '@/app/_components/RegisterStep2';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const paso1 = (props = {}) =>
  render(<RegisterStep1 setVista={vi.fn()} setEmail={vi.fn()} solicitaProfesor={false} setSolicitaProfesor={vi.fn()} {...props} />);
const crear = () => screen.getByRole('button', { name: /crear cuenta/i }) as HTMLButtonElement;

async function rellenar(u: ReturnType<typeof userEvent.setup>) {
  await u.type(screen.getByLabelText('Nombre de usuario'), 'Ana');
  await u.type(screen.getByLabelText('Correo institucional'), 'ana@ull.es');
  await u.type(screen.getByLabelText('Contraseña'), '12345678');
  await u.click(screen.getByLabelText(/Acepto los/, { selector: 'input' }));
}

describe('RegisterStep1: los errores en vivo se calculan al renderizar', () => {
  it('sin escribir nada no hay errores y el botón está desactivado', () => {
    paso1();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    expect(crear().disabled).toBe(true);
  });
  it('muestra cada error en cuanto hay algo escrito que no vale, y lo quita al corregirlo', async () => {
    const u = userEvent.setup();
    paso1();
    await u.type(screen.getByLabelText('Nombre de usuario'), 'ab');
    expect(screen.getByText('El nombre debe tener al menos 3 caracteres')).toBeTruthy();
    await u.type(screen.getByLabelText('Nombre de usuario'), 'c');
    expect(screen.queryByText('El nombre debe tener al menos 3 caracteres')).toBeNull();
    await u.type(screen.getByLabelText('Correo institucional'), 'ana');
    expect(screen.getByText('Introduce un correo válido')).toBeTruthy();
    await u.type(screen.getByLabelText('Contraseña'), '123');
    expect(screen.getByText('La contraseña debe tener mínimo 8 caracteres')).toBeTruthy();
  });
  it('el botón se activa solo con todo válido y los términos aceptados', async () => {
    const u = userEvent.setup();
    paso1();
    await u.type(screen.getByLabelText('Nombre de usuario'), 'Ana');
    await u.type(screen.getByLabelText('Correo institucional'), 'ana@ull.es');
    await u.type(screen.getByLabelText('Contraseña'), '12345678');
    expect(crear().disabled).toBe(true); // faltan los términos
    await u.click(screen.getByLabelText(/Acepto los/, { selector: 'input' }));
    expect(crear().disabled).toBe(false);
  });
  it('envía nombre, correo, contraseña y términos, y pasa al paso 2 con el correo', async () => {
    const u = userEvent.setup();
    registrar.mockResolvedValue({ ok: true });
    const setVista = vi.fn();
    const setEmail = vi.fn();
    paso1({ setVista, setEmail });
    await rellenar(u);
    await u.click(crear());
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(1));
    const datos = registrar.mock.calls[0][0] as FormData;
    expect(datos.get('nombre')).toBe('Ana');
    expect(datos.get('email')).toBe('ana@ull.es');
    expect(datos.get('password')).toBe('12345678');
    expect(datos.get('terminos')).toBe('si');
    await waitFor(() => expect(setVista).toHaveBeenCalledWith('registro-2'));
    expect(setEmail).toHaveBeenCalledWith('ana@ull.es');
  });
  it('un error del servidor se muestra y no avanza', async () => {
    const u = userEvent.setup();
    registrar.mockResolvedValue({ error: 'Usa tu correo de la ULL.' });
    const setVista = vi.fn();
    paso1({ setVista });
    await rellenar(u);
    await u.click(crear());
    expect(await screen.findByText('Usa tu correo de la ULL.')).toBeTruthy();
    expect(setVista).not.toHaveBeenCalled();
  });
});

describe('RegisterStep1: casilla «Soy profesor/a»', () => {
  it('empieza desmarcada y al marcarla avisa a la página', async () => {
    const u = userEvent.setup();
    const setSolicitaProfesor = vi.fn();
    paso1({ setSolicitaProfesor });
    const casilla = screen.getByLabelText(/Soy profesor\/a/, { selector: 'input' }) as HTMLInputElement;
    expect(casilla.checked).toBe(false);
    await u.click(casilla);
    expect(setSolicitaProfesor).toHaveBeenCalledWith(true);
  });
  it('refleja el valor que le da la página y explica que mientras tanto será alumno', () => {
    paso1({ solicitaProfesor: true });
    expect((screen.getByLabelText(/Soy profesor\/a/, { selector: 'input' }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(/cuenta de alumno/)).toBeTruthy();
  });
  it('NO es obligatoria: se puede crear la cuenta sin marcarla', async () => {
    const u = userEvent.setup();
    paso1({ solicitaProfesor: false });
    await rellenar(u);
    expect(crear().disabled).toBe(false);
  });
  it('el registro NO envía la casilla (todavía no hay sesión para crear la solicitud)', async () => {
    const u = userEvent.setup();
    registrar.mockResolvedValue({ ok: true });
    paso1({ solicitaProfesor: true });
    await rellenar(u);
    await u.click(crear());
    await waitFor(() => expect(registrar).toHaveBeenCalled());
    expect((registrar.mock.calls[0][0] as FormData).has('solicitaProfesor')).toBe(false);
  });
});

describe('RegisterStep2: envía la elección al verificar el código', () => {
  const montar = (props = {}) =>
    render(<RegisterStep2 email="ana@ull.es" setVista={vi.fn()} solicitaProfesor={true} {...props} />);
  const escribirCodigo = async (u: ReturnType<typeof userEvent.setup>, codigo = '123456') => {
    await u.type(screen.getByLabelText('Código de verificación'), codigo);
    await u.click(screen.getByRole('button', { name: /verificar/i }));
  };

  it('con la casilla marcada envía solicitaProfesor = si', async () => {
    const u = userEvent.setup();
    verificarCodigo.mockResolvedValue({ ok: true });
    montar();
    await escribirCodigo(u);
    await waitFor(() => expect(verificarCodigo).toHaveBeenCalled());
    expect((verificarCodigo.mock.calls[0][0] as FormData).get('solicitaProfesor')).toBe('si');
    expect((verificarCodigo.mock.calls[0][0] as FormData).get('email')).toBe('ana@ull.es');
  });
  it('sin marcarla envía no', async () => {
    const u = userEvent.setup();
    verificarCodigo.mockResolvedValue({ ok: true });
    montar({ solicitaProfesor: false });
    await escribirCodigo(u);
    await waitFor(() => expect(verificarCodigo).toHaveBeenCalled());
    expect((verificarCodigo.mock.calls[0][0] as FormData).get('solicitaProfesor')).toBe('no');
  });
  it('si hay un aviso lo pasa a la página y sigue al paso 3', async () => {
    const u = userEvent.setup();
    verificarCodigo.mockResolvedValue({ ok: true, aviso: 'No hemos podido registrar tu solicitud.' });
    const onAviso = vi.fn();
    const setVista = vi.fn();
    montar({ onAviso, setVista });
    await escribirCodigo(u);
    await waitFor(() => expect(setVista).toHaveBeenCalledWith('registro-3'));
    expect(onAviso).toHaveBeenCalledWith('No hemos podido registrar tu solicitud.');
  });
  it('sin aviso no llama a onAviso', async () => {
    const u = userEvent.setup();
    verificarCodigo.mockResolvedValue({ ok: true });
    const onAviso = vi.fn();
    const setVista = vi.fn();
    montar({ onAviso, setVista });
    await escribirCodigo(u);
    await waitFor(() => expect(setVista).toHaveBeenCalledWith('registro-3'));
    expect(onAviso).not.toHaveBeenCalled();
  });
  it('un código incorrecto no avanza ni avisa de nada', async () => {
    const u = userEvent.setup();
    verificarCodigo.mockResolvedValue({ error: 'Código incorrecto o caducado. Pide uno nuevo.' });
    const setVista = vi.fn();
    const onAviso = vi.fn();
    montar({ setVista, onAviso });
    await escribirCodigo(u, '000000');
    expect(await screen.findByText(/incorrecto o caducado/)).toBeTruthy();
    expect(setVista).not.toHaveBeenCalled();
    expect(onAviso).not.toHaveBeenCalled();
  });
});