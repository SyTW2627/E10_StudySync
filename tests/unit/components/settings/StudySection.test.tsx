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

import StudySection from '@/components/settings/StudySection'

const LS_KEY = 'studysync_study_prefs'

afterEach(() => { cleanup(); localStorage.clear() })
beforeEach(() => vi.clearAllMocks())

describe('StudySection', () => {
  it('renderiza el título de la sección', async () => {
    await act(async () => { render(<StudySection />) })
    expect(screen.getByRole('heading', { name: /estudio/i })).toBeTruthy()
  })

  it('muestra dos switches (sonido y concentración)', async () => {
    await act(async () => { render(<StudySection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(2)
  })

  it('sonido activo por defecto, concentración desactivada', async () => {
    await act(async () => { render(<StudySection />) })
    const [sound, concentration] = screen.getAllByRole('switch')
    expect(sound.getAttribute('aria-checked')).toBe('true')
    expect(concentration.getAttribute('aria-checked')).toBe('false')
  })

  it('los cambios se persisten en localStorage', async () => {
    await act(async () => { render(<StudySection />) })
    const [soundSwitch] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(soundSwitch) })
    const saved = JSON.parse(localStorage.getItem(LS_KEY) ?? '{}')
    expect(Object.keys(saved).length).toBeGreaterThan(0)
  })

  it('carga preferencias desde localStorage al montar', async () => {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ sound: false, concentration: true })
    )
    await act(async () => { render(<StudySection />) })
    const [sound, concentration] = screen.getAllByRole('switch')
    expect(sound.getAttribute('aria-checked')).toBe('false')
    expect(concentration.getAttribute('aria-checked')).toBe('true')
  })

  it('localStorage malformado usa defaults sin lanzar error', async () => {
    localStorage.setItem(LS_KEY, '{{ not valid json')
    await act(async () => { render(<StudySection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(2)
  })

  it('activar concentración cambia su estado a true', async () => {
    await act(async () => { render(<StudySection />) })
    const [, concentration] = screen.getAllByRole('switch')
    expect(concentration.getAttribute('aria-checked')).toBe('false')
    await act(async () => { fireEvent.click(concentration) })
    expect(concentration.getAttribute('aria-checked')).toBe('true')
  })

  it('hacer doble clic en sonido restaura el estado original', async () => {
    await act(async () => { render(<StudySection />) })
    const [sound] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(sound) })
    await act(async () => { fireEvent.click(sound) })
    expect(sound.getAttribute('aria-checked')).toBe('true')
  })
})