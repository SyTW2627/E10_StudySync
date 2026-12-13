import { AccessToken } from 'livekit-server-sdk';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  microfonoPermitidoEnFase,
  nombreSalaVoz,
  permisosVoz,
} from '@/lib/voice/voice-permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: salaId } = await context.params;
  if (!salaId) {
    return NextResponse.json({ error: 'Sala no válida' }, { status: 400 });
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;

  if (!apiKey || !apiSecret || !livekitUrl) {
    return NextResponse.json(
      { error: 'LiveKit no está configurado en el servidor.' },
      { status: 500 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  // Solo pueden pedir token de voz los participantes actuales de una sala activa
  const { data: participacion, error: partError } = await supabase
    .from('participantes')
    .select('perfil_id, salas!inner(activa)')
    .eq('sala_id', salaId)
    .eq('perfil_id', user.id)
    .eq('salas.activa', true)
    .maybeSingle();

  if (partError) {
    return NextResponse.json({ error: partError.message }, { status: 500 });
  }

  if (!participacion) {
    return NextResponse.json(
      { error: 'No tienes acceso a la llamada de esta sala' },
      { status: 403 }
    );
  }

  // Ajusta 'nombre' si en tu tabla public.perfiles la columna se llama distinto (ej. 'username')
  const { data: perfil } = await supabase
    .from('perfiles')
    .select('nombre')
    .eq('id', user.id)
    .maybeSingle();

  const nombreParticipante =
    perfil?.nombre ||
    (typeof user.user_metadata?.nombre === 'string' && user.user_metadata.nombre) ||
    user.email?.split('@')[0] ||
    'Estudiante';

  // El micrófono solo se permite en los descansos: lo aplica LiveKit, no solo el cliente
  const { data: pomodoro } = await supabase
    .from('pomodoro')
    .select('fase')
    .eq('sala_id', salaId)
    .maybeSingle();

  const roomName = nombreSalaVoz(salaId);

  const accessToken = new AccessToken(apiKey, apiSecret, {
    identity: user.id,
    name: nombreParticipante,
    ttl: '2h',
  });

  accessToken.addGrant({
    roomJoin: true,
    room: roomName,
    ...permisosVoz(microfonoPermitidoEnFase(pomodoro?.fase)),
  });

  const token = await accessToken.toJwt();

  return NextResponse.json({
    token,
    url: livekitUrl,
    roomName,
  });
}