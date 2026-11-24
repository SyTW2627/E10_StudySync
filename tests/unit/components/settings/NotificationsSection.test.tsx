import { cleanup, render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id }: any) => (
    <button
      role="switch"
      aria-checked={checked}
      id={id}
      onClick={() => onCheckedChange(!checked)}
      data-testid={id}
    />
  ),
}))

import NotificationsSection from '@/components/settings/NotificationsSection'

const LS_KEY = 'studysync_notif_prefs'

afterEach(() => { cleanup(); localStorage.clear() })
beforeEach(() => vi.clearAllMocks())

describe('NotificationsSection', () => {
  it('renderiza el título de la sección', async () => {
    await act(async () => { render(<NotificationsSection />) })
    expect(screen.getByRole('heading', { name: /notificaciones/i })).toBeTruthy()
  })

  it('muestra los cuatro items de notificación', async () => {
    await act(async () => { render(<NotificationsSection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(4)
  })

  it('los tres primeros switches están activados por defecto', async () => {
    await act(async () => { render(<NotificationsSection />) })
    const switches = screen.getAllByRole('switch')
    expect(switches[0].getAttribute('aria-checked')).toBe('true')
    expect(switches[1].getAttribute('aria-checked')).toBe('true')
    expect(switches[2].getAttribute('aria-checked')).toBe('true')
  })

  it('el switch de correo semanal está desactivado por defecto', async () => {
    await act(async () => { render(<NotificationsSection />) })
    const switches = screen.getAllByRole('switch')
    expect(switches[3].getAttribute('aria-checked')).toBe('false')
  })

  it('hacer clic en un switch activo lo desactiva', async () => {
    await act(async () => { render(<NotificationsSection />) })
    const [first] = screen.getAllByRole('switch')
    expect(first.getAttribute('aria-checked')).toBe('true')
    await act(async () => { fireEvent.click(first) })
    expect(first.getAttribute('aria-checked')).toBe('false')
  })

  it('hacer clic en el switch de correo (inactivo) lo activa', async () => {
    await act(async () => { render(<NotificationsSection />) })
    const switches = screen.getAllByRole('switch')
    const weekly = switches[3]
    expect(weekly.getAttribute('aria-checked')).toBe('false')
    await act(async () => { fireEvent.click(weekly) })
    expect(weekly.getAttribute('aria-checked')).toBe('true')
  })

  it('el cambio se persiste en localStorage', async () => {
    await act(async () => { render(<NotificationsSection />) })
    const [first] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(first) })
    const saved = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}')
    expect(Object.keys(saved).length).toBeGreaterThan(0)
  })

  it('carga preferencias desde localStorage al montar', async () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({
        friendRequests: false,
        roomInvites:    false,
        dailyReminder:  false,
        weeklyEmail:    false,
      })
    )
    await act(async () => { render(<NotificationsSection />) })
    const switches = screen.getAllByRole('switch')
    for (const sw of switches) {
      expect(sw.getAttribute('aria-checked')).toBe('false')
    }
  })

  it('localStorage malformado no rompe el componente (usa defaults)', async () => {
    localStorage.setItem(LS_KEY, '{invalid_json')
    await act(async () => { render(<NotificationsSection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(4)
  })

  it('hacer doble clic restaura el estado original', async () => {
    await act(async () => { render(<NotificationsSection />) })
    const [first] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(first) })
    await act(async () => { fireEvent.click(first) })
    expect(first.getAttribute('aria-checked')).toBe('true')
  })
})
