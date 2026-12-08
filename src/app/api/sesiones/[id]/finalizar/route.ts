import { NextResponse } from 'next/server';
import { finalizarSesionSala } from '@/lib/salas/sesiones-actions';

// Cierra una sesión de estudio sin pasar por el modal de salida. Lo usa la sala al cerrar la
// pestaña, recargar o navegar fuera (fetch con keepalive: una Server Action no llega a enviarse
// mientras la página se descarga). La sesión se cierra hasta su último latido y suma sus minutos;
// si ya estaba cerrada no hace nada. El participante sigue en la sala: si vuelve (recarga),
// empieza otra sesión, y si no vuelve la limpieza automática lo saca a los 5 minutos.
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: 'Sesión no válida' }, { status: 400 });
  }

  const res = await finalizarSesionSala(id);
  if (res.error) {
    return NextResponse.json({ error: 'No se pudo cerrar la sesión' }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
