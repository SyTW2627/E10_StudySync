import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const registrar = vi.fn();
vi.mock('@/lib/auth/registro/register1-actions', () => ({ registrar: (...a: unknown[]) => registrar(...a) }));

import RegisterStep1 from '@/app/_components/RegisterStep1';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const montar = (props = {}) =>
  render(<RegisterStep1 setVista={vi.fn()} setEmail={vi.fn()} solicitaProfesor={false} setSolicitaProfesor={vi.fn()} {...props} />);

describe('RegisterStep1: mostrar y ocultar la contraseña', () => {
  it('el ojo alterna el campo entre password y texto', async () => {
    const u = userEvent.setup();
    const { container } = montar();
    const campo = screen.getByLabelText('Contraseña') as HTMLInputElement;
    expect(campo.type).toBe('password');
    expect(container.querySelector('svg.lucide-eye-off')).not.toBeNull();

    await u.click(container.querySelector('svg.lucide-eye-off')!.closest('button')!);
    expect(campo.type).toBe('text');
    expect(container.querySelector('svg.lucide-eye')).not.toBeNull();

    await u.click(container.querySelector('svg.lucide-eye')!.closest('button')!);
    expect(campo.type).toBe('password');
  });
});

describe('RegisterStep1: términos obligatorios', () => {
  it('si se envía sin aceptar los términos muestra el error y NO llama al servidor', async () => {
    const setVista = vi.fn();
    const { container } = montar({ setVista });
    fireEvent.submit(container.querySelector('form')!);
    expect(await screen.findByText('Debes aceptar los términos y la política de privacidad.')).toBeTruthy();
    expect(registrar).not.toHaveBeenCalled();
    expect(setVista).not.toHaveBeenCalled();
  });

  it('el correo se normaliza (minúsculas y sin espacios) antes de pasarlo al paso 2', async () => {
    const u = userEvent.setup();
    registrar.mockResolvedValue({ ok: true });
    const setEmail = vi.fn();
    const setVista = vi.fn();
    montar({ setEmail, setVista });
    await u.type(screen.getByLabelText('Nombre de usuario'), 'Ana');
    fireEvent.change(screen.getByLabelText('Correo institucional'), { target: { value: 'Ana@ULL.es' } });
    await u.type(screen.getByLabelText('Contraseña'), '12345678');
    await u.click(screen.getByLabelText(/Acepto los/, { selector: 'input' }));
    await u.click(screen.getByRole('button', { name: /crear cuenta/i }));
    await waitFor(() => expect(setVista).toHaveBeenCalledWith('registro-2'));
    expect(setEmail).toHaveBeenCalledWith('ana@ull.es');
  });
});

describe('RegisterStep1: bloque <details> de solicitud de profesor', () => {
  it('muestra el resumen "Saber más"', () => {
    montar();
    expect(screen.getByText('Saber más')).toBeTruthy();
  });

  it('el texto explicativo está en el DOM', () => {
    montar();
    expect(screen.getByText(/Un administrador revisará tu solicitud/i)).toBeTruthy();
  });

  it('hacer clic en <details> no llama a setSolicitaProfesor', () => {
    const setSolicitaProfesor = vi.fn();
    montar({ setSolicitaProfesor });
    const details = screen.getByText('Saber más').closest('details')!;
    fireEvent.click(details);
    expect(setSolicitaProfesor).not.toHaveBeenCalled();
  });
});