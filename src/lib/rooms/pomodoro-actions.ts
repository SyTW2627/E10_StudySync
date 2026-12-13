'use server';

import { createClient } from '@/lib/supabase/server';
import { sincronizarPermisosVozSala } from '@/lib/voice/voice-permissions';

export type FasePomodoro = 'estudio' | 'descanso_corto' | 'descanso_largo';

export type PomodoroEstado = {
  sala_id: string;
  fase: FasePomodoro;
  ciclo: number;
  en_marcha: boolean;
  inicio_ts: string | null;
  segundos_transcurridos: number;
  minutos_estudio: number;
  minutos_descanso_corto: number;
  minutos_descanso_largo: number;
};

async function leerEstadoPomodoro(salaId: string) {
  const supabase = await createClient();
  return supabase
    .from('pomodoro')
    .select(
      'sala_id, fase, ciclo, en_marcha, inicio_ts, segundos_transcurridos, minutos_estudio, minutos_descanso_corto, minutos_descanso_largo'
    )
    .eq('sala_id', salaId)
    .single<PomodoroEstado>();
}

export async function iniciarPomodoro(salaId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('iniciar_pomodoro', {
    p_sala_id: salaId,
  });

  if (error) return { error: error.message, code: error.code };

  const { data, error: fetchError } = await leerEstadoPomodoro(salaId);
  if (fetchError) return { error: fetchError.message };
  return { data };
}

export async function pausarPomodoro(salaId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('pausar_pomodoro', {
    p_sala_id: salaId,
  });

  if (error) return { error: error.message, code: error.code };

  const { data, error: fetchError } = await leerEstadoPomodoro(salaId);
  if (fetchError) return { error: fetchError.message };
  return { data };
}

export async function saltarFasePomodoro(salaId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc('saltar_fase_pomodoro', {
    p_sala_id: salaId,
  });

  if (error) return { error: error.message, code: error.code };

  const { data, error: fetchError } = await leerEstadoPomodoro(salaId);
  if (fetchError) return { error: fetchError.message };

  // Cambió la fase: LiveKit quita o devuelve el permiso de hablar a toda la llamada
  await sincronizarPermisosVozSala(salaId, data.fase);
  return { data };
}