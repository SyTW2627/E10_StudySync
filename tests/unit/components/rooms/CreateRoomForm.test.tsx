// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const crearSala = vi.fn();
vi.mock('@/lib/rooms/create-room-actions', () => ({ crearSala: (...a: unknown[]) => crearSala(...a) }));

// Supabase del navegador falso: dos grados y, para el grado 1, dos asignaturas
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: (tabla: string) => {
      const q: Record<string, unknown> = {};
      const datos = tabla === 'grados'
        ? [{ id: 1, nombre: 'Informática' }, { id: 2, nombre: 'Matemáticas' }]
        : [{ id: 11, nombre: 'Programación I' }, { id: 12, nombre: 'Álgebra' }];
      for (const m of ['select', 'eq', 'order']) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: datos, error: null }).then(ok);
      return q;
    },
  }),
}));

import CreateRoomForm from '@/components/rooms/CreateRoomForm';

const usuario = () => userEvent.setup();
const enviar = () => screen.getByRole('button', { name: /crear sala/i });

async function rellenarValido(u: ReturnType<typeof usuario>) {
  await u.type(screen.getByLabelText('Nombre de la sala'), 'Álgebra: repaso');
  await u.selectOptions(await screen.findByLabelText('Grado', {}, { timeout: 2000 }) as HTMLSelectElement, '1');
  await waitFor(() => expect((screen.getByLabelText('Asignatura') as HTMLSelectElement).disabled).toBe(false));
  await u.selectOptions(screen.getByLabelText('Asignatura'), '12');
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('CreateRoomForm', () => {
  it('carga los grados y, al elegir uno, activa las asignaturas de ese grado', async () => {
    const u = usuario();
    render(<CreateRoomForm />);
    const asignatura = screen.getByLabelText('Asignatura') as HTMLSelectElement;
    expect(asignatura.disabled).toBe(true);
    await u.selectOptions(await screen.findByLabelText('Grado'), '1');
    await waitFor(() => expect(asignatura.disabled).toBe(false));
    expect(screen.getByRole('option', { name: 'Álgebra' })).toBeTruthy();
  });

  it('no muestra errores al abrirse: solo cuando se intenta enviar', () => {
    render(<CreateRoomForm />);
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('enviar vacío muestra un error bajo cada campo y NO llama al servidor', async () => {
    const u = usuario();
    render(<CreateRoomForm />);
    await u.clear(screen.getByLabelText('Máximo de participantes'));
    await u.click(enviar());
    expect(await screen.findByText(/al menos 3 caracteres/)).toBeTruthy();
    expect(screen.getByText('Elige una asignatura.')).toBeTruthy();
    expect(screen.getByText(/Mínimo 2 participantes/)).toBeTruthy();
    expect(crearSala).not.toHaveBeenCalled();
  });

  it('al salir de un campo con un valor no válido, muestra su error sin esperar al envío', async () => {
    const u = usuario();
    render(<CreateRoomForm />);
    await u.type(screen.getByLabelText('Nombre de la sala'), 'ab');
    expect(screen.queryByText(/al menos 3 caracteres/)).toBeNull(); // todavía escribiendo
    await u.tab();
    expect(await screen.findByText(/al menos 3 caracteres/)).toBeTruthy();
    expect(screen.queryByText('Elige una asignatura.')).toBeNull(); // otros campos, sin tocar
  });

  it('el error desaparece en cuanto el valor es correcto', async () => {
    const u = usuario();
    render(<CreateRoomForm />);
    await u.type(screen.getByLabelText('Nombre de la sala'), 'ab');
    await u.tab();
    expect(await screen.findByText(/al menos 3 caracteres/)).toBeTruthy();
    await u.type(screen.getByLabelText('Nombre de la sala'), 'c');
    await waitFor(() => expect(screen.queryByText(/al menos 3 caracteres/)).toBeNull());
  });

  it('el campo contraseña solo aparece en las salas privadas y se exige', async () => {
    const u = usuario();
    render(<CreateRoomForm />);
    expect(screen.queryByLabelText(/Contraseña/)).toBeNull();
    await u.selectOptions(screen.getByLabelText('Privacidad'), 'privada');
    expect(screen.getByLabelText(/Contraseña/)).toBeTruthy();
    await u.click(enviar());
    expect(await screen.findByText(/necesitan una contraseña de 4 a 64/)).toBeTruthy();
    expect(crearSala).not.toHaveBeenCalled();
  });

  it('con datos válidos envía el formulario, avisa al popup y entra en la sala', async () => {
    const u = usuario();
    crearSala.mockResolvedValue({ ok: true, id: 'abc-123' });
    const onCreada = vi.fn();
    render(<CreateRoomForm onCreada={onCreada} />);
    await rellenarValido(u);
    await u.click(enviar());

    await waitFor(() => expect(crearSala).toHaveBeenCalledTimes(1));
    const datos = crearSala.mock.calls[0][0] as FormData;
    expect(datos.get('nombre')).toBe('Álgebra: repaso');
    expect(datos.get('asignaturaId')).toBe('12');
    expect(datos.get('limiteUsuarios')).toBe('10');
    expect(datos.get('tipo')).toBe('publica');
    expect(datos.get('minutosEstudio')).toBe('25');
    expect(datos.get('minutosDescansoCorto')).toBe('5');
    expect(datos.get('minutosDescansoLargo')).toBe('15');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/sala/abc-123'));
    expect(onCreada).toHaveBeenCalledWith('abc-123');
  });

  it('permite aplicar un preset del Pomodoro y envía los tiempos configurados', async () => {
    const u = usuario();
    crearSala.mockResolvedValue({ ok: true, id: 'pomo-1' });
    render(<CreateRoomForm />);
    await rellenarValido(u);
    await u.click(screen.getByRole('button', { name: /Intenso \(50\/10\/20\)/i }));

    expect((screen.getByLabelText('Estudio') as HTMLInputElement).value).toBe('50');
    expect((screen.getByLabelText('Desc. corto') as HTMLInputElement).value).toBe('10');
    expect((screen.getByLabelText('Desc. largo') as HTMLInputElement).value).toBe('20');

    await u.click(enviar());
    await waitFor(() => expect(crearSala).toHaveBeenCalledTimes(1));
    const datos = crearSala.mock.calls[0][0] as FormData;
    expect(datos.get('minutosEstudio')).toBe('50');
    expect(datos.get('minutosDescansoCorto')).toBe('10');
    expect(datos.get('minutosDescansoLargo')).toBe('20');
  });

  it('valida los tiempos del Pomodoro y no llama al servidor si están fuera de rango', async () => {
    const u = usuario();
    render(<CreateRoomForm />);
    await rellenarValido(u);
    const estudio = screen.getByLabelText('Estudio');
    await u.clear(estudio);
    await u.type(estudio, '0');
    await u.click(enviar());

    await waitFor(() => expect(estudio.getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(crearSala).not.toHaveBeenCalled();
  });

  it('una sala privada envía su contraseña', async () => {
    const u = usuario();
    crearSala.mockResolvedValue({ ok: true, id: 'x1' });
    render(<CreateRoomForm />);
    await rellenarValido(u);
    await u.selectOptions(screen.getByLabelText('Privacidad'), 'privada');
    await u.type(screen.getByLabelText(/Contraseña/), 'clave1234');
    await u.click(enviar());
    await waitFor(() => expect(crearSala).toHaveBeenCalled());
    expect((crearSala.mock.calls[0][0] as FormData).get('password')).toBe('clave1234');
  });

  it('mientras se crea, el botón se desactiva y avisa', async () => {
    const u = usuario();
    let terminar: (v: unknown) => void = () => {};
    crearSala.mockReturnValue(new Promise((r) => { terminar = r; }));
    render(<CreateRoomForm />);
    await rellenarValido(u);
    await u.click(enviar());
    const boton = await screen.findByRole('button', { name: /creando sala/i });
    expect((boton as HTMLButtonElement).disabled).toBe(true);
    terminar({ error: 'x' });
  });

  it('un error del servidor sobre un campo sale bajo ese campo y no navega', async () => {
    const u = usuario();
    crearSala.mockResolvedValue({ error: 'La asignatura elegida no existe.', campo: 'asignaturaId' });
    const onCreada = vi.fn();
    render(<CreateRoomForm onCreada={onCreada} />);
    await rellenarValido(u);
    await u.click(enviar());
    expect(await screen.findByText('La asignatura elegida no existe.')).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(onCreada).not.toHaveBeenCalled();
  });

  it('un error general del servidor sale encima del botón, y los campos conservan lo escrito', async () => {
    const u = usuario();
    crearSala.mockResolvedValue({ error: 'No se pudo crear la sala. Inténtalo de nuevo.' });
    render(<CreateRoomForm />);
    await rellenarValido(u);
    await u.click(enviar());
    expect(await screen.findByText('No se pudo crear la sala. Inténtalo de nuevo.')).toBeTruthy();
    expect((screen.getByLabelText('Nombre de la sala') as HTMLInputElement).value).toBe('Álgebra: repaso');
    expect((screen.getByLabelText('Asignatura') as HTMLSelectElement).value).toBe('12');
  });
});