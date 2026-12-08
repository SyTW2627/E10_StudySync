import { createClient } from '@/lib/supabase/server';
import { Clock, Flame, CheckCircle2 } from 'lucide-react';
import { calcularRachas } from '@/lib/fechas';

function inicioSemanaLunes(ref = new Date()): Date {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay(); // 0 = domingo
  d.setDate(d.getDate() + (dow === 0 ? -6 : 1 - dow));
  return d;
}

function fmtHoras(h: number): string {
  return h.toLocaleString('es-ES', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export async function StatsBar() {
  const supabase = await createClient();

  const lunesEsta = inicioSemanaLunes();
  const lunesAnterior = new Date(lunesEsta);
  lunesAnterior.setDate(lunesAnterior.getDate() - 7);

  // Sesiones de las dos últimas semanas (horas + pomodoros)
  const { data: recientes } = await supabase
    .from('sesiones')
    .select('entrada, minutos')
    .not('salida', 'is', null)
    .not('minutos', 'is', null)
    .gte('entrada', lunesAnterior.toISOString());

  const unAnoAtras = new Date();
  unAnoAtras.setFullYear(unAnoAtras.getFullYear() - 1);

  const { data: historial } = await supabase
    .from('sesiones')
    .select('salida')
    .not('salida', 'is', null)
    .gte('entrada', unAnoAtras.toISOString());

  const lunesEstaMs = lunesEsta.getTime();

  const semanaActual = (recientes ?? []).filter(
    (s) => new Date(s.entrada).getTime() >= lunesEstaMs,
  );
  const semanaAnterior = (recientes ?? []).filter((s) => {
    const t = new Date(s.entrada).getTime();
    return t >= lunesAnterior.getTime() && t < lunesEstaMs;
  });

  const horasEsta = semanaActual.reduce((a, s) => a + (s.minutos ?? 0), 0) / 60;
  const horasAnt = semanaAnterior.reduce((a, s) => a + (s.minutos ?? 0), 0) / 60;
  const difHoras = horasEsta - horasAnt;

  // Pomodoros = sesiones completadas esta semana
  const pomodoros = semanaActual.length;

  // Racha: días en hora de Madrid según el fin de cada sesión, igual que el logro de racha
  const { actual: rachaActual, record: rachaRecord } = calcularRachas(
    (historial ?? []).map((s) => s.salida as string),
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {/* Horas esta semana */}
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/30">
          <Clock className="h-5 w-5 text-red-500" />
        </span>
        <div>
          <p className="text-xs text-muted-foreground">Horas esta semana</p>
          <p className="text-xl font-bold leading-tight text-foreground">
            {fmtHoras(horasEsta)} h
            {horasAnt > 0 && (
              <span
                className={`ml-2 text-xs font-medium ${
                  difHoras >= 0
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-red-500'
                }`}
              >
                {difHoras >= 0 ? '+' : ''}
                {fmtHoras(difHoras)} h vs. la anterior
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Racha de estudio */}
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-900/30">
          <Flame className="h-5 w-5 text-purple-500" />
        </span>
        <div>
          <p className="text-xs text-muted-foreground">Racha de estudio</p>
          <p className="text-xl font-bold leading-tight text-foreground">
            {rachaActual} días{' '}
            {rachaRecord > 0 && (
              <span className="text-xs font-medium text-muted-foreground">
                Tu récord: {rachaRecord} días
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Pomodoros completados */}
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-green-100 dark:bg-green-900/30">
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        </span>
        <div>
          <p className="text-xs text-muted-foreground">Pomodoros completados</p>
          <p className="text-xl font-bold leading-tight text-foreground">
            {pomodoros}{' '}
            <span className="text-xs font-medium text-muted-foreground">
              Esta semana
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
