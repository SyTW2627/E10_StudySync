import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/settings/SettingsSidebar', () => ({
  default: ({ onNavigate }: { onNavigate: (id: string) => void }) => (
    <nav data-testid="sidebar">
      <button onClick={() => onNavigate('account')}>Cuenta</button>
      <button onClick={() => onNavigate('appearance')}>Apariencia</button>
    </nav>
  ),
}))

vi.mock('@/components/settings/AccountSection', () => ({
  default: () => <section id="account">AccountSection</section>,
}))

vi.mock('@/components/settings/AppearanceSection', () => ({
  default: () => <section id="appearance">AppearanceSection</section>,
}))

vi.mock('@/components/settings/NotificationsSection', () => ({
  default: () => <section id="notifications">NotificationsSection</section>,
}))

vi.mock('@/components/settings/PrivacySection', () => ({
  default: () => <section id="privacy">PrivacySection</section>,
}))

vi.mock('@/components/settings/StudySection', () => ({
  default: () => <section id="study">StudySection</section>,
}))

Element.prototype.scrollIntoView = vi.fn()

vi.mock('@/components/dashboard/Header', () => ({
  default: () => <div data-testid="header" />,
}))

import SettingsClient from '@/components/settings/SettingsClient'

const PROFILE = {
  id: 'u1',
  nombre: 'Paulo',
  avatar_url: null,
  rol: 'estudiante',
  grado_id: 1,
  curso: 2,
  profesor_verificado: false,
  minutos_totales: 0,
  puntos_experiencia: 0,
  musica_url: null,
}

const GRADOS = [{ id: 1, nombre: 'Ingeniería Informática' }]

function renderClient() {
  return render(
    <SettingsClient profile={PROFILE} email="paulo@ull.edu.es" grados={GRADOS} />
  )
}

afterEach(cleanup)

describe('SettingsClient', () => {
  it('renderiza el sidebar', () => {
    renderClient()
    expect(screen.getByTestId('sidebar')).toBeTruthy()
  })

  it('renderiza todas las secciones', () => {
    renderClient()
    expect(screen.getByText('AccountSection')).toBeTruthy()
    expect(screen.getByText('AppearanceSection')).toBeTruthy()
    expect(screen.getByText('NotificationsSection')).toBeTruthy()
    expect(screen.getByText('PrivacySection')).toBeTruthy()
    expect(screen.getByText('StudySection')).toBeTruthy()
  })

  it('las secciones tienen sus ids correctos', () => {
    renderClient()
    expect(document.getElementById('account')).toBeTruthy()
    expect(document.getElementById('appearance')).toBeTruthy()
    expect(document.getElementById('notifications')).toBeTruthy()
    expect(document.getElementById('privacy')).toBeTruthy()
    expect(document.getElementById('study')).toBeTruthy()
  })

  it('clic en nav llama a scrollIntoView de la sección correspondiente', () => {
    renderClient()
    const spySIV = vi.mocked(Element.prototype.scrollIntoView)
    fireEvent.click(screen.getByRole('button', { name: 'Apariencia' }))
    expect(spySIV).toHaveBeenCalled()
  })

  it('muestra el título "Ajustes" en el layout', () => {
    renderClient()
    expect(screen.getByRole('heading', { name: /ajustes/i })).toBeTruthy()
  })
})
