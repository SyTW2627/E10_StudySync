import { cleanup, render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
 
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
 
vi.mock('@/lib/settings/settings-actions', () => ({
  updateAccountSettings: vi.fn(),
}))
 
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: any) => (
    <select
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      data-testid="select"
    >
      {children}
    </select>
  ),
  SelectTrigger:  ({ children }: any) => <>{children}</>,
  SelectValue:    ({ placeholder }: any) => <option value="">{placeholder}</option>,
  SelectContent:  ({ children }: any) => <>{children}</>,
  SelectItem:     ({ value, children }: any) => <option value={value}>{children}</option>,
}))
 
import { toast } from 'sonner'
import { updateAccountSettings } from '@/lib/settings/settings-actions'
import AccountSection from '@/components/settings/AccountSection'
 
const GRADOS = [
  { id: 1, nombre: 'Ingeniería Informática' },
  { id: 2, nombre: 'Medicina' },
]
 
const PROFILE = {
  id: 'u1',
  nombre: 'Paulo',
  avatar_url: null as null,
  rol: 'estudiante',
  grado_id: 1,
  curso: 2,
  profesor_verificado: false,
  minutos_totales: 0,
  puntos_experiencia: 0,
  musica_url: null as null,
}
 
function renderSection(overrides: Partial<typeof PROFILE> = {}) {
  return render(
    <AccountSection
      profile={{ ...PROFILE, ...overrides }}
      email="paulo@ull.edu.es"
      grados={GRADOS}
    />
  )
}
 
afterEach(cleanup)
beforeEach(() => vi.clearAllMocks())
 
describe('AccountSection', () => {
  it('muestra el nombre inicial en el input', () => {
    renderSection()
    expect(screen.getByDisplayValue('Paulo')).toBeTruthy()
  })
 
  it('muestra el email y está deshabilitado', () => {
    renderSection()
    const emailInput = screen.getByDisplayValue('paulo@ull.edu.es') as HTMLInputElement
    expect(emailInput.disabled).toBe(true)
  })
 
  it('el botón Guardar está deshabilitado mientras no haya cambios', () => {
    renderSection()
    const btn = screen.getByRole('button', { name: /guardar/i }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })
 
  it('no muestra el botón Cancelar sin cambios pendientes', () => {
    renderSection()
    expect(screen.queryByRole('button', { name: /cancelar/i })).toBeNull()
  })
 
  it('al cambiar el nombre aparece Cancelar y se habilita Guardar', () => {
    renderSection()
    fireEvent.change(screen.getByDisplayValue('Paulo'), { target: { value: 'Paulo Nuevo' } })
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeTruthy()
    const saveBtn = screen.getByRole('button', { name: /guardar/i }) as HTMLButtonElement
    expect(saveBtn.disabled).toBe(false)
  })
 
  it('Cancelar restaura el nombre original y oculta el botón Cancelar', () => {
    renderSection()
    fireEvent.change(screen.getByDisplayValue('Paulo'), { target: { value: 'Otro' } })
    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(screen.getByDisplayValue('Paulo')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /cancelar/i })).toBeNull()
  })
 
  it('Guardar llama a updateAccountSettings con los datos correctos', async () => {
    vi.mocked(updateAccountSettings).mockResolvedValue({ success: true })
    renderSection()
    fireEvent.change(screen.getByDisplayValue('Paulo'), { target: { value: 'Paulo Nuevo' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /guardar/i }))
    })
    await waitFor(() =>
      expect(updateAccountSettings).toHaveBeenCalledWith({
        nombre:   'Paulo Nuevo',
        grado_id: 1,
        curso:    2,
      })
    )
  })
 
  it('muestra toast.success cuando el guardado tiene éxito', async () => {
    vi.mocked(updateAccountSettings).mockResolvedValue({ success: true })
    renderSection()
    fireEvent.change(screen.getByDisplayValue('Paulo'), { target: { value: 'X' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /guardar/i }))
    })
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/guardad/i))
    )
  })
 
  it('muestra toast.error cuando updateAccountSettings devuelve error', async () => {
    vi.mocked(updateAccountSettings).mockResolvedValue({ error: 'Error de servidor' })
    renderSection()
    fireEvent.change(screen.getByDisplayValue('Paulo'), { target: { value: 'X' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /guardar/i }))
    })
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Error de servidor')
    )
  })
 
  it('funciona con profile.grado_id null (sin grado asignado)', () => {
    renderSection({ grado_id: null as any })
    expect(screen.getByDisplayValue('Paulo')).toBeTruthy()
  })
 
  it('funciona con profile.curso null (sin curso asignado)', () => {
    renderSection({ curso: null as any })
    expect(screen.getByDisplayValue('Paulo')).toBeTruthy()
  })

  it('cambiar el grado marca el formulario como sucio', () => {
    renderSection()
    const [gradoSelect] = screen.getAllByTestId('select')
    fireEvent.change(gradoSelect, { target: { value: '' } })
    expect(screen.getByRole('button', { name: /guardar/i })).not.toBeDisabled()
  })

  it('cambiar el curso marca el formulario como sucio', () => {
    renderSection()
    const [, cursoSelect] = screen.getAllByTestId('select')
    fireEvent.change(cursoSelect, { target: { value: '4º' } })
    expect(screen.getByRole('button', { name: /guardar/i })).not.toBeDisabled()
  })
})
 
