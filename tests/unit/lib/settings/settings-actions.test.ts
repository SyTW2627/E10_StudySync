import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

import { updateAccountSettings } from '@/lib/settings/settings-actions'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

function mockSupabase(user: object | null, dbError: string | null = null) {
  const mockEq = vi.fn().mockResolvedValue({
    error: dbError ? { message: dbError } : null,
  })
  const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq })
  const mockFrom   = vi.fn().mockReturnValue({ update: mockUpdate })

  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user },
        error: user ? null : new Error('no user'),
      }),
    },
    from: mockFrom,
  } as any)

  return { mockFrom, mockUpdate, mockEq }
}

describe('updateAccountSettings', () => {
  beforeEach(() => vi.clearAllMocks())

  it('devuelve { error: "No autenticado" } si no hay usuario', async () => {
    mockSupabase(null)
    const result = await updateAccountSettings({ nombre: 'Test', grado_id: null, curso: null })
    expect(result).toEqual({ error: 'No autenticado' })
  })

  it('no llama a supabase.from si no hay usuario', async () => {
    const { mockFrom } = mockSupabase(null)
    await updateAccountSettings({ nombre: 'Test', grado_id: null, curso: null })
    expect(mockFrom).not.toHaveBeenCalled()
  })

  it('devuelve { error } si falla la actualización en la BD', async () => {
    mockSupabase({ id: 'u1' }, 'duplicate key value')
    const result = await updateAccountSettings({ nombre: 'Paulo', grado_id: 1, curso: 2 })
    expect(result).toEqual({ error: 'duplicate key value' })
  })

  it('no llama a revalidatePath cuando hay error de BD', async () => {
    mockSupabase({ id: 'u1' }, 'some db error')
    await updateAccountSettings({ nombre: 'Paulo', grado_id: null, curso: null })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('devuelve { success: true } cuando todo va bien', async () => {
    mockSupabase({ id: 'u1' })
    const result = await updateAccountSettings({ nombre: 'Paulo', grado_id: 1, curso: 2 })
    expect(result).toEqual({ success: true })
  })

  it('llama a revalidatePath("/settings") al tener éxito', async () => {
    mockSupabase({ id: 'u1' })
    await updateAccountSettings({ nombre: 'Paulo', grado_id: 1, curso: 2 })
    expect(revalidatePath).toHaveBeenCalledWith('/settings')
    expect(revalidatePath).toHaveBeenCalledTimes(1)
  })

  it('recorta espacios del nombre antes de guardarlo', async () => {
    const { mockUpdate } = mockSupabase({ id: 'u1' })
    await updateAccountSettings({ nombre: '  Paulo Rodríguez  ', grado_id: null, curso: null })
    expect(mockUpdate).toHaveBeenCalledWith({
      nombre:   'Paulo Rodríguez',
      grado_id: null,
      curso:    null,
    })
  })

  it('envía grado_id y curso tal cual cuando se pasan valores', async () => {
    const { mockUpdate } = mockSupabase({ id: 'u1' })
    await updateAccountSettings({ nombre: 'Paulo', grado_id: 3, curso: 1 })
    expect(mockUpdate).toHaveBeenCalledWith({ nombre: 'Paulo', grado_id: 3, curso: 1 })
  })

  it('llama a eq con el id del usuario autenticado', async () => {
    const { mockEq } = mockSupabase({ id: 'abc-123' })
    await updateAccountSettings({ nombre: 'Paulo', grado_id: null, curso: null })
    expect(mockEq).toHaveBeenCalledWith('id', 'abc-123')
  })

  it('actualiza la tabla "perfiles"', async () => {
    const { mockFrom } = mockSupabase({ id: 'u1' })
    await updateAccountSettings({ nombre: 'Paulo', grado_id: null, curso: null })
    expect(mockFrom).toHaveBeenCalledWith('perfiles')
  })
})
