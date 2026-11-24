'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function updateAccountSettings(data: {
  nombre: string
  grado_id: number | null
  curso: number | null
}): Promise<{ success?: true; error?: string }> {
  const supabase = await createClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return { error: 'No autenticado' }

  const { error } = await supabase
    .from('perfiles')
    .update({
      nombre: data.nombre.trim(),
      grado_id: data.grado_id,
      curso: data.curso,
    })
    .eq('id', user.id)

  if (error) return { error: error.message }

  revalidatePath('/settings')
  return { success: true }
}