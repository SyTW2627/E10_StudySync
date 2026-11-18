// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const eliminarSala = vi.fn();
vi.mock('@/lib/salas/edit-delete-room-actions', () => ({
  eliminarSala: (...a: unknown[]) => eliminarSala(...a),
}));

import EliminarSalaBoton from '@/components/salas/DeleteRoomButton';

const abrirConfirmacion = async (u: ReturnType<typeof userEvent.setup>) =>
  u.click(screen.getByRole('button', { name: 'Eliminar sala' }));

beforeEach(() => vi.clearAllMocks());

describe('DeleteRoomButton (EliminarSalaBoton)', () => {
  it('al principio solo muestra el botón «Eliminar sala», sin confirmación ni llamadas', () => {
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} />);
    expect(screen.getByRole('button', { name: 'Eliminar sala' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(eliminarSala).not.toHaveBeenCalled();
  });

  it('pedir eliminar muestra la confirmación con el nombre y NO borra todavía', async () => {
    const u = userEvent.setup();
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} />);
    await abrirConfirmacion(u);
    const aviso = screen.getByRole('alertdialog', { name: 'Confirmar eliminación' });
    expect(aviso).toHaveTextContent('«Álgebra»');
    expect(aviso).toHaveTextContent('Esta acción no se puede deshacer');
    expect(screen.getByRole('button', { name: 'Sí, eliminar' })).toBeInTheDocument();
    expect(eliminarSala).not.toHaveBeenCalled();
  });

  it('si solo está el creador (ocupados <= 1) no avisa de expulsiones', async () => {
    const u = userEvent.setup();
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} />);
    await abrirConfirmacion(u);
    expect(screen.getByRole('alertdialog').textContent).not.toMatch(/expulsará/);
  });

  it('si hay más gente, avisa de a cuántas personas se expulsa (ocupados - 1)', async () => {
    const u = userEvent.setup();
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={4} />);
    await abrirConfirmacion(u);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('se expulsará a las 3 personas que hay dentro');
  });

  it('«Cancelar» vuelve al botón inicial sin llamar al servidor', async () => {
    const u = userEvent.setup();
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} />);
    await abrirConfirmacion(u);
    await u.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Eliminar sala' })).toBeInTheDocument();
    expect(eliminarSala).not.toHaveBeenCalled();
  });

  it('confirmar llama a eliminarSala con el id, avisa con onEliminada y vuelve a la página principal', async () => {
    const u = userEvent.setup();
    eliminarSala.mockResolvedValue({ ok: true });
    const onEliminada = vi.fn();
    render(<EliminarSalaBoton salaId="sala-42" nombre="Álgebra" ocupados={1} onEliminada={onEliminada} />);
    await abrirConfirmacion(u);
    await u.click(screen.getByRole('button', { name: 'Sí, eliminar' }));

    await waitFor(() => expect(eliminarSala).toHaveBeenCalledTimes(1));
    expect((eliminarSala.mock.calls[0][0] as FormData).get('salaId')).toBe('sala-42');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(onEliminada).toHaveBeenCalledTimes(1);
  });

  it('funciona también sin la propiedad opcional onEliminada', async () => {
    const u = userEvent.setup();
    eliminarSala.mockResolvedValue({ ok: true });
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} />);
    await abrirConfirmacion(u);
    await u.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
  });

  it('mientras elimina, los botones se desactivan y el texto cambia', async () => {
    const u = userEvent.setup();
    let terminar: (v: unknown) => void = () => {};
    eliminarSala.mockReturnValue(new Promise((r) => { terminar = r; }));
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} />);
    await abrirConfirmacion(u);
    await u.click(screen.getByRole('button', { name: 'Sí, eliminar' }));

    const eliminando = await screen.findByRole('button', { name: 'Eliminando…' });
    expect(eliminando).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    terminar({ error: 'x' });
    await screen.findByRole('button', { name: 'Sí, eliminar' });
  });

  it('un error del servidor se muestra, no navega, no avisa y permite reintentar', async () => {
    const u = userEvent.setup();
    eliminarSala.mockResolvedValue({ error: 'No tienes permiso para esto, o la sala ya no existe.' });
    const onEliminada = vi.fn();
    render(<EliminarSalaBoton salaId="s1" nombre="Álgebra" ocupados={1} onEliminada={onEliminada} />);
    await abrirConfirmacion(u);
    await u.click(screen.getByRole('button', { name: 'Sí, eliminar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para esto, o la sala ya no existe.');
    expect(push).not.toHaveBeenCalled();
    expect(onEliminada).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sí, eliminar' })).toBeEnabled();
  });
});
