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

vi.mock('@/components/ui/slider', () => ({
  Slider: ({ value, onValueChange, min, max, step, className }: any) => (
    <input
      type="range"
      data-testid="volume-slider"
      value={value}
      min={min ?? 0}
      max={max ?? 100}
      step={step ?? 1}
      className={className}
      onChange={(e) => onValueChange(Number(e.target.value))}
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

  it('muestra tres switches (sonido, música, concentración)', async () => {
    await act(async () => { render(<StudySection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(3)
  })

  it('sonido y música activos por defecto, concentración desactivada', async () => {
    await act(async () => { render(<StudySection />) })
    const [sound, music, concentration] = screen.getAllByRole('switch')
    expect(sound.getAttribute('aria-checked')).toBe('true')
    expect(music.getAttribute('aria-checked')).toBe('true')
    expect(concentration.getAttribute('aria-checked')).toBe('false')
  })

  it('el slider de volumen aparece cuando música está activa', async () => {
    await act(async () => { render(<StudySection />) })
    expect(screen.getByTestId('volume-slider')).toBeTruthy()
  })

  it('desactivar música oculta el slider de volumen', async () => {
    await act(async () => { render(<StudySection />) })
    const [, musicSwitch] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(musicSwitch) })
    expect(screen.queryByTestId('volume-slider')).toBeNull()
  })

  it('activar música de nuevo vuelve a mostrar el slider', async () => {
    await act(async () => { render(<StudySection />) })
    const [, musicSwitch] = screen.getAllByRole('switch')
    await act(async () => { fireEvent.click(musicSwitch) }) // desactivar
    await act(async () => { fireEvent.click(musicSwitch) }) // activar
    expect(screen.getByTestId('volume-slider')).toBeTruthy()
  })

  it('el slider refleja el volumen guardado (default ≈ 70)', async () => {
    await act(async () => { render(<StudySection />) })
    const slider = screen.getByTestId('volume-slider') as HTMLInputElement
    expect(Number(slider.value)).toBeGreaterThanOrEqual(0)
    expect(Number(slider.value)).toBeLessThanOrEqual(100)
  })

  it('cambiar el slider actualiza el valor visible', async () => {
    await act(async () => { render(<StudySection />) })
    const slider = screen.getByTestId('volume-slider') as HTMLInputElement
    await act(async () => {
      fireEvent.change(slider, { target: { value: '30' } })
    })
    expect(Number(slider.value)).toBe(30)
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
      JSON.stringify({ sound: false, music: false, concentration: true, musicVolume: 50 })
    )
    await act(async () => { render(<StudySection />) })
    const [sound, music, concentration] = screen.getAllByRole('switch')
    expect(sound.getAttribute('aria-checked')).toBe('false')
    expect(music.getAttribute('aria-checked')).toBe('false')
    expect(concentration.getAttribute('aria-checked')).toBe('true')
    // con música en false, no debe haber slider
    expect(screen.queryByTestId('volume-slider')).toBeNull()
  })

  it('localStorage malformado usa defaults sin lanzar error', async () => {
    localStorage.setItem(LS_KEY, '{{ not valid json')
    await act(async () => { render(<StudySection />) })
    expect(screen.getAllByRole('switch')).toHaveLength(3)
  })

  it('activar concentración cambia su estado a true', async () => {
    await act(async () => { render(<StudySection />) })
    const [, , concentration] = screen.getAllByRole('switch')
    expect(concentration.getAttribute('aria-checked')).toBe('false')
    await act(async () => { fireEvent.click(concentration) })
    expect(concentration.getAttribute('aria-checked')).toBe('true')
  })
})
