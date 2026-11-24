import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SettingsClient from '@/components/settings/SettingsClient'  // ← nueva ruta

export const metadata = { title: 'Ajustes · StudySync' }

type Grado = { id: number; nombre: string }

export default async function SettingsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, { data: grados }] = await Promise.all([
    supabase.from('perfiles').select('*').eq('id', user.id).single(),
    supabase.from('grados').select('id, nombre').order('id'),
  ])

  if (!profile) redirect('/login')

  return (
    <SettingsClient
      profile={profile}
      email={user.email ?? ''}
      grados={(grados as Grado[]) ?? []}
    />
  )
}