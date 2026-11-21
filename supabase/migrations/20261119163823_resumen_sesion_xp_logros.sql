-- ===========================================================================
-- finalizar_sesion_sala: cierra la sesión, suma minutos y XP (1 XP / min),
-- evalúa los logros pendientes en `logros` y devuelve el resumen en JSONB.
-- ===========================================================================
drop function if exists public.finalizar_sesion_sala(uuid);

create or replace function public.finalizar_sesion_sala(p_sesion_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_sala_id uuid;
  v_minutos int := 0;
  v_ya_cerrada boolean := false;
  v_companeros int := 0;
  v_pomodoros int := 0;
  v_xp_anterior int := 0;
  v_xp_ganada int := 0;
  v_xp_total int := 0;
  v_minutos_totales int := 0;
  v_horas int := 0;
  v_sesiones int := 0;
  v_madrugadas int := 0;
  v_racha_dias int := 0;
  v_salas_creadas int := 0;
  v_nuevos_logros jsonb := '[]'::jsonb;
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  -- 1. Cerramos la sesión si sigue abierta
  update public.sesiones
     set salida = now(),
         minutos = greatest(0, floor(extract(epoch from (now() - entrada)) / 60)::int),
         last_heartbeat = now()
   where id = p_sesion_id
     and user_id = v_usuario
     and salida is null
  returning sala_id, minutos into v_sala_id, v_minutos;

  -- Si ya estaba cerrada (doble clic o reintento), leemos sus datos sin volver a dar XP
  if not found then
    select sala_id, coalesce(minutos, 0)
      into v_sala_id, v_minutos
      from public.sesiones
     where id = p_sesion_id
       and user_id = v_usuario;

    if not found then
      raise exception 'Sesión no encontrada' using errcode = 'SL004';
    end if;

    v_ya_cerrada := true;
  end if;

  -- 2. Compañeros en la sala (otros participantes antes de ejecutar salir_sala) y ciclos Pomodoro
  if v_sala_id is not null then
    select count(*)::int
      into v_companeros
      from public.participantes
     where sala_id = v_sala_id
       and perfil_id <> v_usuario;

    select coalesce(ciclo, 0)::int
      into v_pomodoros
      from public.pomodoro
     where sala_id = v_sala_id;
  end if;

  -- 3. Sumar minutos totales y XP (1 XP por cada minuto estudiado)
  select coalesce(puntos_experiencia, 0), coalesce(minutos_totales, 0)
    into v_xp_anterior, v_minutos_totales
    from public.perfiles
   where id = v_usuario
   for update;

  if not v_ya_cerrada then
    v_xp_ganada := v_minutos;
    v_xp_total := v_xp_anterior + v_xp_ganada;
    v_minutos_totales := v_minutos_totales + v_minutos;

    update public.perfiles
       set minutos_totales = v_minutos_totales,
           puntos_experiencia = v_xp_total
     where id = v_usuario;
  else
    v_xp_ganada := 0;
    v_xp_total := v_xp_anterior;
  end if;

  -- 4. Calcular métricas actuales del usuario para evaluar logros
  v_horas := floor(v_minutos_totales / 60)::int;

  select count(*)::int,
         count(*) filter (
           where extract(hour from (entrada at time zone 'Europe/Madrid')) < 8
         )::int
    into v_sesiones, v_madrugadas
    from public.sesiones
   where user_id = v_usuario
     and salida is not null;

  select count(*)::int
    into v_salas_creadas
    from public.salas
   where creator_id = v_usuario;

  -- Racha de días consecutivos estudiando hasta hoy (zona horaria España)
  with dias as (
    select distinct (salida at time zone 'Europe/Madrid')::date as dia
      from public.sesiones
     where user_id = v_usuario
       and salida is not null
  ),
  ordenados as (
    select dia,
           row_number() over (order by dia desc) as rn
      from dias
     where dia <= (now() at time zone 'Europe/Madrid')::date
  )
  select count(*)::int
    into v_racha_dias
    from ordenados
   where dia = (now() at time zone 'Europe/Madrid')::date - (rn - 1)::int;

  -- 5. Insertar logros recién cumplidos y devolverlos
  with candidatos as (
    select l.id, l.codigo, l.nombre, l.descripcion, l.icono
      from public.logros l
     where not exists (
       select 1
         from public.usuario_logros ul
        where ul.user_id = v_usuario
          and ul.logro_id = l.id
     )
       and (
         case l.tipo_metrica
           when 'horas'         then v_horas
           when 'sesiones'      then v_sesiones
           when 'madrugadas'    then v_madrugadas
           when 'racha_dias'    then v_racha_dias
           when 'salas_creadas' then v_salas_creadas
           else -1
         end
       ) >= greatest(l.cantidad_requerida, 1)
  ),
  insertados as (
    insert into public.usuario_logros (user_id, logro_id)
    select v_usuario, id from candidatos
    returning logro_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'codigo', c.codigo,
        'nombre', c.nombre,
        'descripcion', c.descripcion,
        'icono', c.icono
      )
    ),
    '[]'::jsonb
  )
    into v_nuevos_logros
    from candidatos c
    join insertados i on i.logro_id = c.id;

  return jsonb_build_object(
    'minutos', v_minutos,
    'xp_ganada', v_xp_ganada,
    'xp_anterior', v_xp_anterior,
    'xp_total', v_xp_total,
    'pomodoros', v_pomodoros,
    'companeros', v_companeros,
    'nuevos_logros', v_nuevos_logros
  );
end;
$$;

revoke execute on function public.finalizar_sesion_sala(uuid) from public, anon;
grant execute on function public.finalizar_sesion_sala(uuid) to authenticated;