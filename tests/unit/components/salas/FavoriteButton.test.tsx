import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockToggle = vi.fn();

vi.mock('@/lib/salas/favorites-actions', () => ({
  toggleFavoritoAsignatura: (...args: unknown[]) => mockToggle(...args),
}));

import FavoritoAsignaturaButton from '@/components/salas/FavoriteButton';

beforeEach(() => {
  mockToggle.mockReset();
  mockToggle.mockResolvedValue({ error: null });
});

describe('estado inicial', () => {
  it('cuando no es favorita, aria-pressed es false', () => {
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
  });

  it('cuando es favorita, aria-pressed es true', () => {
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={true} />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('cuando no es favorita, el title indica que se puede marcar', () => {
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);
    expect(screen.getByRole('button').getAttribute('title')).toBe(
      'Marcar asignatura favorita',
    );
  });

  it('cuando es favorita, el title indica que se puede quitar', () => {
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={true} />);
    expect(screen.getByRole('button').getAttribute('title')).toBe(
      'Quitar asignatura de favoritos',
    );
  });

  it('el botón no está deshabilitado en reposo', () => {
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);
    expect(screen.getByRole('button')).not.toBeDisabled();
  });
});

describe('actualización optimista al hacer clic', () => {
  it('invierte aria-pressed inmediatamente antes de recibir respuesta', async () => {
    let resolve: (v: { error: null }) => void;
    mockToggle.mockReturnValue(new Promise<{ error: null }>((res) => { resolve = res; }));

    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={5} esFavorita={false} />);

    void u.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true'),
    );

    expect(mockToggle).toHaveBeenCalledOnce();
    resolve!({ error: null });
  });

  it('llama a toggleFavoritoAsignatura con el id y el estado previo', async () => {
    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={42} esFavorita={false} />);
    await u.click(screen.getByRole('button'));
    expect(mockToggle).toHaveBeenCalledWith(42, false);
  });

  it('pasa esFavorita=true cuando se desmarca', async () => {
    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={7} esFavorita={true} />);
    await u.click(screen.getByRole('button'));
    expect(mockToggle).toHaveBeenCalledWith(7, true);
  });
});

describe('estado de carga', () => {
  it('el botón se deshabilita mientras la acción está en curso', async () => {
    let resolve: (v: { error: null }) => void;
    mockToggle.mockReturnValue(new Promise<{ error: null }>((res) => { resolve = res; }));

    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    void u.click(screen.getByRole('button'));

    await waitFor(() => expect(screen.getByRole('button')).toBeDisabled());

    resolve!({ error: null });
    await waitFor(() => expect(screen.getByRole('button')).not.toBeDisabled());
  });

  it('un segundo clic durante la carga no llama de nuevo a la acción', async () => {
    let resolve: (v: { error: null }) => void;
    mockToggle.mockReturnValue(new Promise<{ error: null }>((res) => { resolve = res; }));

    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    void u.click(screen.getByRole('button'));
    await waitFor(() => expect(screen.getByRole('button')).toBeDisabled());

    await u.click(screen.getByRole('button'));
    expect(mockToggle).toHaveBeenCalledOnce();

    resolve!({ error: null });
  });
});

describe('manejo de errores', () => {
  it('si la acción devuelve error, el estado vuelve al valor original', async () => {
    mockToggle.mockResolvedValue({ error: 'Error de red' });

    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    await u.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false'),
    );
  });

  it('tras el error el botón vuelve a estar habilitado', async () => {
    mockToggle.mockResolvedValue({ error: 'Error de red' });

    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    await u.click(screen.getByRole('button'));

    await waitFor(() => expect(screen.getByRole('button')).not.toBeDisabled());
  });

  it('tras el error el title vuelve al estado original', async () => {
    mockToggle.mockResolvedValue({ error: 'Error de red' });

    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    await u.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('button').getAttribute('title')).toBe(
        'Marcar asignatura favorita',
      ),
    );
  });
});

describe('tras éxito', () => {
  it('el estado permanece invertido después de la respuesta exitosa', async () => {
    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    await u.click(screen.getByRole('button'));

    await waitFor(() => expect(screen.getByRole('button')).not.toBeDisabled());
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('el title refleja el nuevo estado tras el éxito', async () => {
    const u = userEvent.setup();
    render(<FavoritoAsignaturaButton asignaturaId={1} esFavorita={false} />);

    await u.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(screen.getByRole('button').getAttribute('title')).toBe(
        'Quitar asignatura de favoritos',
      ),
    );
  });
});
