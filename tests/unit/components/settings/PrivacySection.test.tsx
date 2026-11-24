import { cleanup, render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id }: any) => (
    <button
      role="switch"
      aria-checked={checked}
      id={id}
      onClick={() => onCheckedChange(!checked)}
      data-testid={id ?? 'switch'}
    />
  ),
}))

import PrivacySection from '@/components/settings/PrivacySection'

const LS_KEY = 'studysync_privacy_prefs'

afterEach(() => { cleanup(); localStorage.clear() })
beforeEach(() => vi.clearAllMocks())

describe('PrivacySection', () => {
  it('renderiza el título de la sección', async () => {
    await act(async () => { render(<PrivacySection />) })
    expect(screen.getByRole('heading', { name: /privacidad/i })).toBeTruthy()
  })

  it('muestra exactamente cuatro switches', async () => {
    await act(async () => { render(<PrivacySection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(4)
  })

  it('los cuatro switches están activados por defecto', async () => {
    await act(async () => { render(<PrivacySection />) })
    for (const sw of screen.getAllByRole('switch')) {
      expect(sw.getAttribute('aria-checked')).toBe('true')
    }
  })

  it('hacer clic en un switch lo desactiva', async () => {
    await act(async () => { render(<PrivacySection />) })
    const [first] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(first) })
    expect(first.getAttribute('aria-checked')).toBe('false')
  })

  it('hacer doble clic restaura el switch a activo', async () => {
    await act(async () => { render(<PrivacySection />) })
    const [first] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(first) })
    await act(async () => { fireEvent.click(first) })
    expect(first.getAttribute('aria-checked')).toBe('true')
  })

  it('la preferencia se persiste en localStorage al cambiar', async () => {
    await act(async () => { render(<PrivacySection />) })
    const [first] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(first) })
    const saved = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}')
    const values = Object.values(saved)
    expect(values).toContain(false)
  })

  it('carga estado guardado en localStorage al montar', async () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({
        publicProfile:      false,
        showOnlineStatus:   true,
        showStudyHistory:   false,
        allowFriendRequests: true,
      })
    )
    await act(async () => { render(<PrivacySection />) })
    const [s0, s1, s2, s3] = screen.getAllByRole('switch')
    expect(s0.getAttribute('aria-checked')).toBe('false')
    expect(s1.getAttribute('aria-checked')).toBe('true')
    expect(s2.getAttribute('aria-checked')).toBe('false')
    expect(s3.getAttribute('aria-checked')).toBe('true')
  })

  it('localStorage totalmente desactivado no rompe el componente', async () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({
        publicProfile:      false,
        showOnlineStatus:   false,
        showStudyHistory:   false,
        allowFriendRequests: false,
      })
    )
    await act(async () => { render(<PrivacySection />) })
    for (const sw of screen.getAllByRole('switch')) {
      expect(sw.getAttribute('aria-checked')).toBe('false')
    }
  })

  it('localStorage malformado usa los valores por defecto', async () => {
    localStorage.setItem(LS_KEY, 'esto no es json válido {{{')
    await act(async () => { render(<PrivacySection />) })
    for (const sw of screen.getAllByRole('switch')) {
      expect(sw.getAttribute('aria-checked')).toBe('true')
    }
  })

  it('las etiquetas de los cuatro items son visibles', async () => {
    await act(async () => { render(<PrivacySection />) })
    expect(screen.getByText('Perfil público')).toBeTruthy()
    expect(screen.getByText(/estado en línea/i)).toBeTruthy()
    expect(screen.getByText(/historial de estudio/i)).toBeTruthy()
    expect(screen.getByText(/solicitudes de amistad/i)).toBeTruthy()
  })
})
