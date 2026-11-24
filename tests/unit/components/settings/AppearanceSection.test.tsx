import { cleanup, render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AppearanceSection from '@/components/settings/AppearanceSection'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('dark')

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches:            false,
      media:              '',
      addEventListener:   vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
})

afterEach(() => {
  cleanup()
  document.documentElement.classList.remove('dark')
})

describe('AppearanceSection', () => {
  it('muestra los tres botones de tema', () => {
    render(<AppearanceSection />)
    expect(screen.getByText('Sistema')).toBeTruthy()
    expect(screen.getByText('Claro')).toBeTruthy()
    expect(screen.getByText('Oscuro')).toBeTruthy()
  })

  it('clic en "Oscuro" añade la clase dark al <html>', () => {
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Oscuro'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('clic en "Oscuro" guarda "dark" en localStorage', () => {
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Oscuro'))
    expect(localStorage.getItem('studysync_theme')).toBe('dark')
  })

  it('clic en "Claro" elimina la clase dark del <html>', () => {
    document.documentElement.classList.add('dark')
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Claro'))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('clic en "Claro" guarda "light" en localStorage', () => {
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Claro'))
    expect(localStorage.getItem('studysync_theme')).toBe('light')
  })

  it('clic en "Sistema" guarda "system" en localStorage', () => {
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Sistema'))
    expect(localStorage.getItem('studysync_theme')).toBe('system')
  })

  it('clic en "Sistema" aplica dark si el SO lo prefiere', () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches:            true,   // sistema → dark
      media:              '(prefers-color-scheme: dark)',
      addEventListener:   vi.fn(),
      removeEventListener: vi.fn(),
    } as any)
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Sistema'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('clic en "Sistema" elimina dark si el SO prefiere light', () => {
    document.documentElement.classList.add('dark')
    vi.mocked(window.matchMedia).mockReturnValue({
      matches:            false,
      media:              '(prefers-color-scheme: dark)',
      addEventListener:   vi.fn(),
      removeEventListener: vi.fn(),
    } as any)
    render(<AppearanceSection />)
    fireEvent.click(screen.getByText('Sistema'))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('al montar, aplica "dark" si localStorage contiene "dark"', async () => {
    localStorage.setItem('studysync_theme', 'dark')
    await act(async () => { render(<AppearanceSection />) })
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('al montar, elimina "dark" si localStorage contiene "light"', async () => {
    document.documentElement.classList.add('dark')
    localStorage.setItem('studysync_theme', 'light')
    await act(async () => { render(<AppearanceSection />) })
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('no rompe si localStorage está vacío (usa sistema por defecto)', async () => {
    await act(async () => { render(<AppearanceSection />) })
    expect(screen.getByText('Sistema')).toBeTruthy()
  })

  it('muestra la sección de Vista previa', () => {
    render(<AppearanceSection />)
    expect(screen.getByText(/vista previa/i)).toBeTruthy()
  })
})
