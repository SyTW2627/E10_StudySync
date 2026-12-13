// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// El formulario real tiene sus propios tests: aquí se sustituye por uno que permite avisar de «creada»
vi.mock('@/components/rooms/CreateRoomForm', () => ({
  default: ({ onCreada }: { onCreada?: (id: string) => void }) => (
    <button type="button" onClick={() => onCreada?.('sala-1')}>
      Simular sala creada
    </button>
  ),
}));

import { CreateRoomButton } from '@/components/rooms/CreateRoomButton';

beforeEach(() => vi.clearAllMocks());

describe('CreateRoomButton', () => {
  it('muestra el botón «Crear sala» y el popup empieza cerrado', () => {
    render(<CreateRoomButton />);
    expect(screen.getByRole('button', { name: /crear sala/i })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Simular sala creada')).toBeNull();
  });

  it('al pulsar el botón abre el popup con el título y el formulario', async () => {
    const u = userEvent.setup();
    render(<CreateRoomButton />);
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Simular sala creada')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Crear sala' })).toBeInTheDocument();
  });

  it('cuando el formulario avisa de que la sala se ha creado, el popup se cierra', async () => {
    const u = userEvent.setup();
    render(<CreateRoomButton />);
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    await u.click(await screen.findByText('Simular sala creada'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('el popup se cierra con Escape (onOpenChange) y se puede volver a abrir', async () => {
    const u = userEvent.setup();
    render(<CreateRoomButton />);
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    await screen.findByRole('dialog');
    await u.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await u.click(screen.getByRole('button', { name: /crear sala/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});
