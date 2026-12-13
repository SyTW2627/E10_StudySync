import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UnirseConCodigoDialog } from '@/components/salas/JoinWithCodeDialog';

// Mocks de los componentes Dialog (Radix usa portales que no funcionan en jsdom)
vi.mock('@/components/ui/dialog', () => ({
  Dialog:        ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader:  ({ children }: any) => <div>{children}</div>,
  DialogTitle:   ({ children }: any) => <h2>{children}</h2>,
  DialogTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/lib/salas/unirse-codigo-actions', () => ({
  unirseConCodigo: vi.fn(),
}));

// Controlamos el estado que devuelve useActionState en cada test
const mockDispatch = vi.fn();
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return { ...actual, useActionState: vi.fn() };
});

import { useActionState } from 'react';
const mockUseActionState = vi.mocked(useActionState);

beforeEach(() => {
  mockUseActionState.mockReturnValue([{}, mockDispatch, false] as any);
});

describe('UnirseConCodigoDialog', () => {
  it('renderiza el botón de acceso', () => {
    render(<UnirseConCodigoDialog />);
    expect(screen.getByText('Unirse con código')).toBeInTheDocument();
  });

  it('muestra el input con el placeholder correcto', () => {
    render(<UnirseConCodigoDialog />);
    expect(screen.getByPlaceholderText('Ej: AB3X7QP')).toBeInTheDocument();
  });

  it('muestra el mensaje de error cuando state.error está presente', () => {
    mockUseActionState.mockReturnValue([
      { error: 'Código inválido o sala no disponible' },
      mockDispatch,
      false,
    ] as any);
    render(<UnirseConCodigoDialog />);
    expect(screen.getByText('Código inválido o sala no disponible')).toBeInTheDocument();
  });

  it('no muestra ningún error cuando el estado está vacío', () => {
    render(<UnirseConCodigoDialog />);
    expect(screen.queryByText(/inválido|llena|sesión/i)).not.toBeInTheDocument();
  });

  it('muestra "Entrando…" y deshabilita el botón mientras está pendiente', () => {
    mockUseActionState.mockReturnValue([{}, mockDispatch, true] as any);
    render(<UnirseConCodigoDialog />);
    const btn = screen.getByRole('button', { name: /entrando/i });
    expect(btn).toBeDisabled();
  });

  it('muestra "Entrar" y el botón habilitado cuando no está pendiente', () => {
    render(<UnirseConCodigoDialog />);
    const btn = screen.getByRole('button', { name: 'Entrar' });
    expect(btn).not.toBeDisabled();
  });
});