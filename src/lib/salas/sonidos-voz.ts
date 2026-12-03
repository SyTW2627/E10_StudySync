export type TipoSonidoVoz = 'unirse' | 'salir' | 'micro_on' | 'micro_off';

let audioCtx: AudioContext | null = null;

function obtenerContexto(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  return audioCtx;
}

const SECUENCIAS: Record<TipoSonidoVoz, number[]> = {
  unirse: [440, 587.33],     // La4 -> Re5 (ascendente)
  salir: [523.25, 392.0],     // Do5 -> Sol4 (descendente)
  micro_on: [523.25, 659.25], // Do5 -> Mi5 (activar micro)
  micro_off: [493.88, 392.0], // Si4 -> Sol4 (silenciar micro)
};

export function reproducirSonidoVoz(tipo: TipoSonidoVoz): void {
  try {
    const ctx = obtenerContexto();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const notas = SECUENCIAS[tipo];
    const ahora = ctx.currentTime;

    notas.forEach((frecuencia, i) => {
      const inicio = ahora + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(frecuencia, inicio);

      gain.gain.setValueAtTime(0.06, inicio);
      gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(inicio);
      osc.stop(inicio + 0.12);
    });
  } catch {
    // Ignorar en entornos sin soporte de audio o bloqueo de autoplay
  }
}