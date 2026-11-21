create or replace function public.configurar_pomodoro(
  p_sala_id uuid,
  p_minutos_estudio smallint,
  p_minutos_descanso_corto smallint,
  p_minutos_descanso_largo smallint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_en_marcha boolean;
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  -- Comprobamos que el usuario es admin de la sala (el trigger alta_sala lo pone al crearla)
  if not exists (
    select 1
      from public.participantes
     where sala_id = p_sala_id
       and perfil_id = v_usuario
       and rol = 'admin'
  ) then
    raise exception 'Solo el administrador puede configurar el Pomodoro' using errcode = 'SL007';
  end if;

  if p_minutos_estudio < 5 or p_minutos_estudio > 120
     or p_minutos_descanso_corto < 1 or p_minutos_descanso_corto > 30
     or p_minutos_descanso_largo < 5 or p_minutos_descanso_largo > 60 then
    raise exception 'Duraciones del Pomodoro fuera de rango' using errcode = 'SL005';
  end if;

  select en_marcha into v_en_marcha
    from public.pomodoro
   where sala_id = p_sala_id
   for update;

  if not found then
    raise exception 'La sala no tiene Pomodoro asociado' using errcode = 'SL004';
  end if;

  if v_en_marcha then
    raise exception 'Pausa el temporizador antes de cambiar las duraciones' using errcode = 'SL005';
  end if;

  update public.pomodoro
     set minutos_estudio = p_minutos_estudio,
         minutos_descanso_corto = p_minutos_descanso_corto,
         minutos_descanso_largo = p_minutos_descanso_largo,
         updated_at = now()
   where sala_id = p_sala_id;
end;
$$;

revoke execute on function public.configurar_pomodoro(uuid, smallint, smallint, smallint) from public, anon;
grant execute on function public.configurar_pomodoro(uuid, smallint, smallint, smallint) to authenticated;