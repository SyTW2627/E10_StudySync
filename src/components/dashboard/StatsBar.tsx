import { createClient } from '@/lib/supabase/server';
import { Clock, Flame, CheckCircle2 } from 'lucide-react';

function inicioSemanaLunes(ref = new Date()): Date {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  const dow = d.getDay(); // 0 = domingo
  d.setDate(d.getDate() + (dow === 0 ? -6 : 1 - dow));
  return d;
}

function calcularRacha(entradasISO: string[]): { actual: number; record: number } {
  if (entradasISO.length === 0) return { actual: 0, record: 0 };

  // Días únicos en formato YYYY-MM-DD, ordenados ascendente
  const unique = [
    ...new Set(entradasISO.map((iso) => iso.slice(0, 10))),
  ].sort();

  if (unique.length === 0) return { actual: 0, record: 0 };

  // Calcular la racha más larga y la racha actual (recorrido lineal)
  let maxStreak = 1;
  let run = 1;

  for (let i = 1; i < unique.length; i++) {
    const prev = new Date(unique[i - 1]).getTime();
    const curr = new Date(unique[i]).getTime();
    const diff = Math.round((curr - prev) / 86_400_000);
    if (diff === 1) {
      run++;
      if (run > maxStreak) maxStreak = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  // La racha está vigente si el último día es hoy o ayer
  const hoy = new Date().toISOString().slice(0, 10);
  const ayer = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const ultimoDia = unique[unique.length - 1];
  const rachaActual = ultimoDia === hoy || ultimoDia === ayer ? run : 0;

  return { actual: rachaActual, record: maxStreak };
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
    .select('entrada')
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

  // Racha
  const { actual: rachaActual, record: rachaRecord } = calcularRacha(
    (historial ?? []).map((s) => s.entrada),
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
