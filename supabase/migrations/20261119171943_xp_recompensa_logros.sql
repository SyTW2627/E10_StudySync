-- ===========================================================================
-- 1. Alinear esquema de public.logros (horas_requeridas -> cantidad_requerida
--    + tipo_metrica) y añadir xp_recompensa con la fórmula actual
-- ===========================================================================
do $$
begin
  if exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'logros'
       and column_name = 'horas_requeridas'
  ) and not exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'logros'
       and column_name = 'cantidad_requerida'
  ) then
    alter table public.logros
      rename column horas_requeridas to cantidad_requerida;
  end if;
end
$$;

alter table public.logros
  add column if not exists tipo_metrica text not null default 'horas',
  add column if not exists xp_recompensa int4 not null default 50;

update public.logros
   set tipo_metrica = case codigo
         when 'primera_sesion' then 'sesiones'
         when 'madrugador'     then 'madrugadas'
         when 'racha_5'        then 'racha_dias'
         when 'maratonista'    then 'horas'
         when 'anfitrion'      then 'salas_creadas'
         when 'centenario'     then 'horas'
         else tipo_metrica
       end,
       cantidad_requerida = case codigo
         when 'primera_sesion' then 1
         when 'madrugador'     then 1
         when 'racha_5'        then 5
         when 'maratonista'    then 10
         when 'anfitrion'      then 5
         when 'centenario'     then 100
         else cantidad_requerida
       end;

update public.logros
   set xp_recompensa = 50 + (
     cantidad_requerida * case when tipo_metrica = 'horas' then 10 else 30 end
   );

-- ===========================================================================
-- 2. Actualizar finalizar_sesion_sala para sumar XP de minutos + XP de logros
-- ===========================================================================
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
  v_xp_minutos int := 0;
  v_xp_logros int := 0;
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

  -- 1. Cerrar la sesión si sigue abierta
  update public.sesiones
     set salida = now(),
         minutos = greatest(0, floor(extract(epoch from (now() - entrada)) / 60)::int),
         last_heartbeat = now()
   where id = p_sesion_id
     and user_id = v_usuario
     and salida is null
  returning sala_id, minutos into v_sala_id, v_minutos;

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

  -- 2. Compañeros en la sala y ciclos Pomodoro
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

  -- 3. Leer estado actual del perfil con bloqueo
  select coalesce(puntos_experiencia, 0), coalesce(minutos_totales, 0)
    into v_xp_anterior, v_minutos_totales
    from public.perfiles
   where id = v_usuario
   for update;

  if not v_ya_cerrada then
    v_xp_minutos := v_minutos;
    v_minutos_totales := v_minutos_totales + v_minutos;

    -- 4. Calcular métricas actualizadas (ya incluyendo los minutos de esta sesión)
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

    -- 5. Insertar logros recién desbloqueados y sumar su xp_recompensa
    with candidatos as (
      select l.id, l.codigo, l.nombre, l.descripcion, l.icono, l.xp_recompensa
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
                 'icono', c.icono,
                 'xp_recompensa', c.xp_recompensa
               )
             ),
             '[]'::jsonb
           ),
           coalesce(sum(c.xp_recompensa), 0)::int
      into v_nuevos_logros, v_xp_logros
      from candidatos c
      join insertados i on i.logro_id = c.id;

    -- 6. Guardar minutos totales y XP combinada (minutos + logros) en perfiles
    v_xp_ganada := v_xp_minutos + v_xp_logros;
    v_xp_total := v_xp_anterior + v_xp_ganada;

    update public.perfiles
       set minutos_totales = v_minutos_totales,
           puntos_experiencia = v_xp_total
     where id = v_usuario;
  else
    v_xp_total := v_xp_anterior;
  end if;

  return jsonb_build_object(
    'minutos', v_minutos,
    'xp_minutos', v_xp_minutos,
    'xp_logros', v_xp_logros,
    'xp_ganada', v_xp_ganada,
    'xp_anterior', v_xp_anterior,
    'xp_total', v_xp_total,
    'pomodoros', v_pomodoros,
    'companeros', v_companeros,
    'nuevos_logros', v_nuevos_logros
  );
end;
$$;