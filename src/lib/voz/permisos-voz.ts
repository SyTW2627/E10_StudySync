// Permisos de la llamada de voz según la fase del Pomodoro.
//
// El micrófono solo se puede usar en los descansos. Antes esa regla vivía solo en el cliente
// (VoiceControl), así que un cliente modificado podía hablar durante el estudio. Ahora la aplica
// LiveKit: el token solo deja publicar audio si la sala está en descanso, y cada vez que cambia
// la fase se actualizan los permisos de todos los que están en la llamada.
//
// Solo para el servidor: usa la clave secreta de LiveKit.
import { RoomServiceClient, TrackSource } from 'livekit-server-sdk';

import type { FasePomodoro } from '@/lib/salas/pomodoro-actions';

export function nombreSalaVoz(salaId: string): string {
  return `sala-${salaId}`;
}

export function microfonoPermitidoEnFase(fase: FasePomodoro | null | undefined): boolean {
  return fase === 'descanso_corto' || fase === 'descanso_largo';
}

/** Permisos completos de un participante (LiveKit los sustituye todos a la vez) */
export function permisosVoz(puedeHablar: boolean) {
  return {
    canPublish: puedeHablar,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: puedeHablar ? [TrackSource.MICROPHONE] : [],
  };
}

/** wss://proyecto.livekit.cloud -> https://proyecto.livekit.cloud (la API REST va por HTTP) */
export function urlApiLiveKit(url: string): string {
  return url.replace(/^wss:\/\//, 'https://').replace(/^ws:\/\//, 'http://');
}

/**
 * Aplica a todos los que están en la llamada de la sala los permisos de la fase indicada.
 * No lanza: si LiveKit no está configurado o la llamada está vacía, no hace nada.
 * Devuelve cuántos participantes se actualizaron.
 */
export async function sincronizarPermisosVozSala(
  salaId: string,
  fase: FasePomodoro | null | undefined,
): Promise<number> {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
  if (!apiKey || !apiSecret || !livekitUrl) return 0;

  const cliente = new RoomServiceClient(urlApiLiveKit(livekitUrl), apiKey, apiSecret);
  const sala = nombreSalaVoz(salaId);
  const permission = permisosVoz(microfonoPermitidoEnFase(fase));

  let participantes;
  try {
    participantes = await cliente.listParticipants(sala);
  } catch {
    // La sala de LiveKit no existe todavía (nadie ha entrado en la llamada)
    return 0;
  }

  const resultados = await Promise.allSettled(
    participantes.map((p) => cliente.updateParticipant(sala, p.identity, { permission })),
  );

  const fallos = resultados.filter((r) => r.status === 'rejected');
  if (fallos.length > 0) {
    console.error('[sincronizarPermisosVozSala] no se pudieron actualizar', fallos.length, 'participantes');
  }
  return resultados.length - fallos.length;
}
