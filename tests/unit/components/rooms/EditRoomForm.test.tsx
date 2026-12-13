// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

const editarSala = vi.fn();
vi.mock('@/lib/salas/edit-delete-room-actions', () => ({
  editarSala: (...a: unknown[]) => editarSala(...a),
}));

import EditarSalaForm, { type SalaEditable } from '@/components/salas/EditRoomForm';

const sala: SalaEditable = {
  id: 'sala-7',
  nombre: 'Álgebra lineal',
  descripcion: 'Repaso de matrices',
  limite_usuarios: 10,
};

const guardar = () => screen.getByRole('button', { name: /guardar cambios/i });
const nombre = () => screen.getByLabelText('Nombre de la sala') as HTMLInputElement;
const limite = () => screen.getByLabelText('Máximo de participantes') as HTMLInputElement;

beforeEach(() => vi.clearAllMocks());

describe('EditRoomForm (EditarSalaForm)', () => {
  it('muestra los datos actuales de la sala y cuántas personas hay dentro', () => {
    render(<EditarSalaForm sala={sala} ocupados={3} />);
    expect(nombre().value).toBe('Álgebra lineal');
    expect((screen.getByLabelText(/Descripción/) as HTMLTextAreaElement).value).toBe('Repaso de matrices');
    expect(limite().value).toBe('10');
    expect(limite().min).toBe('3'); // el límite no puede bajar de los ocupados
    expect(screen.getByText('Ahora hay 3 en la sala.')).toBeInTheDocument();
    expect(screen.getByText('18/300')).toBeInTheDocument();
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('una descripción nula se muestra vacía y el mínimo del límite es 2 si hay poca gente', () => {
    render(<EditarSalaForm sala={{ ...sala, descripcion: null }} ocupados={1} />);
    expect((screen.getByLabelText(/Descripción/) as HTMLTextAreaElement).value).toBe('');
    expect(screen.getByText('0/300')).toBeInTheDocument();
    expect(limite().min).toBe('2');
  });

  it('al escribir en la descripción actualiza el contador', async () => {
    const u = userEvent.setup();
    render(<EditarSalaForm sala={{ ...sala, descripcion: null }} ocupados={1} />);
    await u.type(screen.getByLabelText(/Descripción/), 'Hola');
    expect(screen.getByText('4/300')).toBeInTheDocument();
  });

  it('al salir de un campo no válido muestra su error sin esperar al envío', async () => {
    const u = userEvent.setup();
    render(<EditarSalaForm sala={sala} ocupados={1} />);
    await u.clear(nombre());
    await u.type(nombre(), 'ab');
    expect(screen.queryByText(/al menos 3 caracteres/)).toBeNull(); // todavía escribiendo
    await u.tab();
    expect(await screen.findByText(/al menos 3 caracteres/)).toBeInTheDocument();
    expect(nombre()).toHaveAttribute('aria-invalid', 'true');
    expect(nombre()).toHaveAttribute('aria-describedby', 'error-nombre');
  });

  it('enviar con datos no válidos muestra los errores y NO llama al servidor', async () => {
    const u = userEvent.setup();
    render(<EditarSalaForm sala={sala} ocupados={1} />);
    await u.clear(nombre());
    await u.clear(limite());
    await u.click(guardar());
    expect(await screen.findByText(/al menos 3 caracteres/)).toBeInTheDocument();
    expect(screen.getByText(/Mínimo 2 participantes/)).toBeInTheDocument();
    expect(editarSala).not.toHaveBeenCalled();
  });

  it('el límite no puede ser menor que los participantes actuales', async () => {
    const u = userEvent.setup();
    render(<EditarSalaForm sala={sala} ocupados={5} />);
    await u.clear(limite());
    await u.type(limite(), '3');
    await u.click(guardar());
    expect(await screen.findByText('No puede ser menor que los participantes actuales (5).')).toBeInTheDocument();
    expect(editarSala).not.toHaveBeenCalled();
  });

  it('con datos válidos envía los datos a editarSala, avisa con onGuardada y refresca la página', async () => {
    const u = userEvent.setup();
    editarSala.mockResolvedValue({ ok: true });
    const onGuardada = vi.fn();
    render(<EditarSalaForm sala={sala} ocupados={2} onGuardada={onGuardada} />);
    await u.clear(nombre());
    await u.type(nombre(), 'Álgebra II');
    await u.clear(limite());
    await u.type(limite(), '20');
    await u.click(guardar());

    await waitFor(() => expect(editarSala).toHaveBeenCalledTimes(1));
    const datos = editarSala.mock.calls[0][0] as FormData;
    expect(datos.get('salaId')).toBe('sala-7');
    expect(datos.get('nombre')).toBe('Álgebra II');
    expect(datos.get('descripcion')).toBe('Repaso de matrices');
    expect(datos.get('limiteUsuarios')).toBe('20');
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(onGuardada).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Cambios guardados.');
  });

  it('funciona sin onGuardada y no muestra «Cambios guardados» antes de guardar', async () => {
    const u = userEvent.setup();
    editarSala.mockResolvedValue({ ok: true });
    render(<EditarSalaForm sala={sala} ocupados={1} />);
    expect(screen.queryByRole('status')).toBeNull();
    await u.click(guardar());
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it('mientras guarda, el botón se desactiva y avisa', async () => {
    const u = userEvent.setup();
    let terminar: (v: unknown) => void = () => {};
    editarSala.mockReturnValue(new Promise((r) => { terminar = r; }));
    render(<EditarSalaForm sala={sala} ocupados={1} />);
    await u.click(guardar());
    const boton = await screen.findByRole('button', { name: 'Guardando…' });
    expect(boton).toBeDisabled();
    terminar({ error: 'x' });
    await screen.findByRole('button', { name: 'Guardar cambios' });
  });

  it('un error del servidor sobre un campo sale bajo ese campo y no refresca', async () => {
    const u = userEvent.setup();
    editarSala.mockResolvedValue({ error: 'Ya existe una sala con ese nombre.', campo: 'nombre' });
    const onGuardada = vi.fn();
    render(<EditarSalaForm sala={sala} ocupados={1} onGuardada={onGuardada} />);
    await u.click(guardar());
    const aviso = await screen.findByText('Ya existe una sala con ese nombre.');
    expect(aviso).toHaveAttribute('id', 'error-nombre');
    expect(nombre()).toHaveAttribute('aria-invalid', 'true');
    expect(refresh).not.toHaveBeenCalled();
    expect(onGuardada).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('un error general del servidor sale encima del botón y los campos conservan lo escrito', async () => {
    const u = userEvent.setup();
    editarSala.mockResolvedValue({ error: 'No tienes permiso para esto, o la sala ya no existe.' });
    render(<EditarSalaForm sala={sala} ocupados={1} />);
    await u.clear(nombre());
    await u.type(nombre(), 'Nuevo nombre');
    await u.click(guardar());
    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para esto, o la sala ya no existe.');
    expect(nombre().value).toBe('Nuevo nombre');
    expect(refresh).not.toHaveBeenCalled();
  });
});
