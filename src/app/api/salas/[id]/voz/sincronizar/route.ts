import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sincronizarPermisosVozSala } from '@/lib/voice/voice-permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Lo llama cualquier participante cuando ve que cambia la fase del Pomodoro. La fase se lee de
// la base de datos, no del cliente: llamarlo solo puede aplicar los permisos que tocan, nunca
// dar permiso para hablar durante el estudio.
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: salaId } = await context.params;
  if (!salaId) {
    return NextResponse.json({ error: 'Sala no válida' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  const { data: participacion } = await supabase
    .from('participantes')
    .select('perfil_id')
    .eq('sala_id', salaId)
    .eq('perfil_id', user.id)
    .maybeSingle();

  if (!participacion) {
    return NextResponse.json(
      { error: 'No tienes acceso a la llamada de esta sala' },
      { status: 403 }
    );
  }

  const { data: pomodoro } = await supabase
    .from('pomodoro')
    .select('fase')
    .eq('sala_id', salaId)
    .maybeSingle();

  const actualizados = await sincronizarPermisosVozSala(salaId, pomodoro?.fase);
  return NextResponse.json({ ok: true, actualizados });
}
