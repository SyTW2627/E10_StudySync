import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Header from '@/components/dashboard/Header';
import AdminSolicitudesClient from '@/components/admin/AdminRequest';

export default async function AdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: perfil } = await supabase
    .from('perfiles')
    .select('rol')
    .eq('id', user.id)
    .single();

  if (perfil?.rol !== 'admin') {
    redirect('/dashboard');
  }

  const { data: solicitudes } = await supabase
    .from('solicitudes_profesor')
    .select('id, user_id, estado, created_at, perfiles!user_id (nombre)')
    .order('created_at', { ascending: false });
    
  return (
    <>
      <Header />
      <AdminSolicitudesClient solicitudes={solicitudes ?? []} />
    </>
  );
}
