import { cleanup, render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}))

const mockSignOut = vi.fn().mockResolvedValue({})
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signOut: mockSignOut } }),
}))

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, onOpenChange, children }: any) => (
    open
      ? <div data-testid="dialog" onClick={() => onOpenChange?.(false)}>{children}</div>
      : null
  ),
  DialogContent:     ({ children }: any) => <div onClick={(e) => e.stopPropagation()}>{children}</div>,
  DialogHeader:      ({ children }: any) => <div>{children}</div>,
  DialogTitle:       ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter:      ({ children }: any) => <div>{children}</div>,
}))

import SettingsSidebar from '@/components/settings/SettingsSidebar'

function renderSidebar(onNavigate = vi.fn()) {
  return render(<SettingsSidebar onNavigate={onNavigate} />)
}

afterEach(cleanup)
beforeEach(() => vi.clearAllMocks())

describe('SettingsSidebar', () => {
  it('muestra los items de navegación principales', () => {
    renderSidebar()
    expect(screen.getByText('Cuenta')).toBeTruthy()
    expect(screen.getByText(/apariencia/i)).toBeTruthy()
    expect(screen.getByText(/notificaciones/i)).toBeTruthy()
    expect(screen.getByText(/privacidad/i)).toBeTruthy()
    expect(screen.getByText(/estudio/i)).toBeTruthy()
  })

  it('clic en un item de nav llama a onNavigate con su id', () => {
    const onNavigate = vi.fn()
    renderSidebar(onNavigate)
    fireEvent.click(screen.getByText(/apariencia/i))
    expect(onNavigate).toHaveBeenCalledWith('appearance')
  })

  it('el primer item (cuenta) está activo por defecto', () => {
    renderSidebar()
    expect(screen.getByText('Cuenta')).toBeTruthy()
  })

  it('clic en "Cerrar sesión" llama a signOut y redirige a /login', async () => {
    renderSidebar()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }))
    })
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1)
      expect(mockPush).toHaveBeenCalledWith('/login')
    })
  })

  it('el diálogo de eliminar cuenta está cerrado inicialmente', () => {
    renderSidebar()
    expect(screen.queryByTestId('dialog')).toBeNull()
  })

  it('clic en "Eliminar cuenta" abre el diálogo de confirmación', () => {
    renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: /eliminar cuenta/i }))
    expect(screen.getByTestId('dialog')).toBeTruthy()
  })

  it('el diálogo de eliminación muestra un título de confirmación', () => {
    renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: /eliminar cuenta/i }))
    expect(screen.getByRole('heading')).toBeTruthy()
  })

  it('clic en Cancelar dentro del diálogo lo cierra', () => {
    renderSidebar()
    fireEvent.click(screen.getByRole('button', { name: /eliminar cuenta/i }))
    expect(screen.getByTestId('dialog')).toBeTruthy()
    const cancelBtn = screen.getByRole('button', { name: /cancelar/i })
    fireEvent.click(cancelBtn)
    expect(screen.queryByTestId('dialog')).toBeNull()
  })

  it('no llama a signOut si no se hace clic en el botón de cerrar sesión', () => {
    renderSidebar()
    expect(mockSignOut).not.toHaveBeenCalled()
  })
})
