// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const crearSala = vi.fn();
vi.mock('@/lib/rooms/create-room-actions', () => ({ crearSala: (...a: unknown[]) => crearSala(...a) }));

// Supabase falso configurable: cada tabla devuelve lo que diga `respuesta`
let respuesta: Record<string, { data: unknown }> = {};
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: (tabla: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order']) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(respuesta[tabla] ?? { data: null }).then(ok);
      return q;
    },
  }),
}));

import CreateRoomForm from '@/components/rooms/CreateRoomForm';

const grados = [{ id: 1, nombre: 'Informática' }];
const asignaturas = [{ id: 11, nombre: 'Programación I' }];

async function rellenarValido(u: ReturnType<typeof userEvent.setup>) {
  await u.type(screen.getByLabelText('Nombre de la sala'), 'Sala de prueba');
  await u.selectOptions(await screen.findByLabelText('Grado'), '1');
  await waitFor(() => expect((screen.getByLabelText('Asignatura') as HTMLSelectElement).disabled).toBe(false));
  await u.selectOptions(screen.getByLabelText('Asignatura'), '11');
}

beforeEach(() => {
  vi.clearAllMocks();
  respuesta = { grados: { data: grados }, asignaturas: { data: asignaturas } };
});

describe('CreateRoomForm: ramas adicionales', () => {
  it('al escribir la descripción, el contador de caracteres se actualiza', async () => {
    const u = userEvent.setup();
    render(<CreateRoomForm />);
    expect(screen.getByText('0/300')).toBeInTheDocument();
    await u.type(screen.getByLabelText(/Descripción/), 'Repaso');
    expect((screen.getByLabelText(/Descripción/) as HTMLTextAreaElement).value).toBe('Repaso');
    expect(screen.getByText('6/300')).toBeInTheDocument();
  });

  it('la descripción se envía al servidor', async () => {
    const u = userEvent.setup();
    crearSala.mockResolvedValue({ ok: true, id: 's1' });
    render(<CreateRoomForm />);
    await u.type(screen.getByLabelText(/Descripción/), 'Para repasar');
    await rellenarValido(u);
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    await waitFor(() => expect(crearSala).toHaveBeenCalled());
    expect((crearSala.mock.calls[0][0] as FormData).get('descripcion')).toBe('Para repasar');
  });

  it('si no hay grados (respuesta nula), el desplegable queda sin opciones de grado', async () => {
    respuesta = { grados: { data: null } };
    render(<CreateRoomForm />);
    expect(await screen.findByRole('option', { name: 'Elige un grado' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Informática' })).toBeNull();
  });

  it('si un grado no tiene asignaturas (respuesta nula), la asignatura sigue desactivada', async () => {
    respuesta = { grados: { data: grados }, asignaturas: { data: null } };
    const u = userEvent.setup();
    render(<CreateRoomForm />);
    await u.selectOptions(await screen.findByLabelText('Grado'), '1');
    expect((screen.getByLabelText('Asignatura') as HTMLSelectElement).disabled).toBe(true);
    expect(screen.getByRole('option', { name: 'Elige antes el grado' })).toBeInTheDocument();
  });

  it('un éxito sin id no navega ni avisa', async () => {
    const u = userEvent.setup();
    crearSala.mockResolvedValue({ ok: true });
    const onCreada = vi.fn();
    render(<CreateRoomForm onCreada={onCreada} />);
    await rellenarValido(u);
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    await waitFor(() => expect(crearSala).toHaveBeenCalled());
    await screen.findByRole('button', { name: /crear sala/i });
    expect(push).not.toHaveBeenCalled();
    expect(onCreada).not.toHaveBeenCalled();
  });

  it('un error del servidor sobre la descripción sale una sola vez, bajo ese campo', async () => {
    const u = userEvent.setup();
    crearSala.mockResolvedValue({ error: 'Error de campo', campo: 'descripcion' });
    render(<CreateRoomForm />);
    await rellenarValido(u);
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    expect(await screen.findAllByText('Error de campo')).toHaveLength(1);
    expect(screen.getByLabelText(/Descripción/)).toHaveAttribute('aria-describedby', 'error-descripcion');
  });

  it('cambiar de grado reinicia la asignatura elegida', async () => {
    respuesta = { grados: { data: [...grados, { id: 2, nombre: 'Matemáticas' }] }, asignaturas: { data: asignaturas } };
    const u = userEvent.setup();
    render(<CreateRoomForm />);
    await u.selectOptions(await screen.findByLabelText('Grado'), '1');
    await waitFor(() => expect((screen.getByLabelText('Asignatura') as HTMLSelectElement).disabled).toBe(false));
    await u.selectOptions(screen.getByLabelText('Asignatura'), '11');
    await u.selectOptions(screen.getByLabelText('Grado'), '2');
    await waitFor(() => expect((screen.getByLabelText('Asignatura') as HTMLSelectElement).value).toBe(''));
  });
});
