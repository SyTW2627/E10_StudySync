// GET /api/musica/buscar?q=texto
// Busca canciones en Jamendo. Sin `q` devuelve canciones lo-fi populares.
// Hace de intermediario para que el client_id de Jamendo no llegue nunca al navegador.
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { buscarCanciones, busquedaSchema, ErrorJamendo } from '@/lib/musica/jamendo';

export async function GET(request: NextRequest) {
  // El proxy deja pasar /api/ sin redirigir: cada ruta comprueba la sesión
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return NextResponse.json({ error: 'Inicia sesión para buscar música' }, { status: 401 });
  }

  const parametros = busquedaSchema.safeParse({
    q: request.nextUrl.searchParams.get('q') ?? undefined,
  });
  if (!parametros.success) {
    return NextResponse.json({ error: parametros.error.issues[0].message }, { status: 400 });
  }

  const clientId = process.env.JAMENDO_CLIENT_ID;
  if (!clientId) {
    console.error('[musica] Falta la variable de entorno JAMENDO_CLIENT_ID');
    return NextResponse.json({ error: 'La búsqueda de música no está configurada' }, { status: 503 });
  }

  try {
    const canciones = await buscarCanciones(clientId, parametros.data.q);
    return NextResponse.json({ canciones });
  } catch (e) {
    console.error('[musica] Error al buscar en Jamendo:', e instanceof Error ? e.message : e);
    const mensaje = e instanceof ErrorJamendo ? 'El servicio de música no responde' : 'Error inesperado';
    return NextResponse.json({ error: mensaje }, { status: 502 });
  }
}
