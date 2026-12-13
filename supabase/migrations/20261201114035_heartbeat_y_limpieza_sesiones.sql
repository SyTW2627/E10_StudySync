create or replace function public.latido_sesion(p_sesion_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  update public.sesiones
     set last_heartbeat = now()
   where id = p_sesion_id
     and user_id = v_usuario
     and salida is null;

  return found;
end;
$$;

create or replace function public.iniciar_sesion_sala(p_sala_id uuid)
returns table (id uuid, entrada timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_sesion_id uuid;
  v_entrada timestamptz;
  v_minutos_recuperados int := 0;
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  -- Cerrar sesiones antiguas que quedaron abiertas tras cerrar pestaña/navegador
  with cerradas as (
    update public.sesiones s
       set salida = coalesce(s.last_heartbeat, s.entrada),
           minutos = greatest(
             0,
             floor(extract(epoch from (coalesce(s.last_heartbeat, s.entrada) - s.entrada)) / 60)::int
           )
     where s.user_id = v_usuario
       and s.salida is null
       and coalesce(s.last_heartbeat, s.entrada) < now() - interval '5 minutes'
    returning s.minutos
  )
  select coalesce(sum(minutos), 0)::int
    into v_minutos_recuperados
    from cerradas;

  if v_minutos_recuperados > 0 then
    update public.perfiles
       set minutos_totales = coalesce(minutos_totales, 0) + v_minutos_recuperados,
           puntos_experiencia = coalesce(puntos_experiencia, 0) + v_minutos_recuperados
     where id = v_usuario;
  end if;

  -- Reutilizar únicamente si sigue fresca (recarga F5 / dev) y refrescar su latido
  select s.id, s.entrada
    into v_sesion_id, v_entrada
    from public.sesiones s
   where s.user_id = v_usuario
     and s.sala_id = p_sala_id
     and s.salida is null
   order by s.entrada desc
   limit 1;

  if v_sesion_id is not null then
    update public.sesiones
       set last_heartbeat = now()
     where id = v_sesion_id;
  else
    insert into public.sesiones as s (user_id, sala_id, last_heartbeat)
    values (v_usuario, p_sala_id, now())
    returning s.id, s.entrada into v_sesion_id, v_entrada;
  end if;

  return query select v_sesion_id, v_entrada;
end;
$$;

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

  -- 1. Cerrar la sesión topando la hora final al último latido + 5 minutos
  update public.sesiones
     set salida = least(now(), coalesce(last_heartbeat, entrada) + interval '5 minutes'),
         minutos = greatest(
           0,
           floor(
             extract(
               epoch from (
                 least(now(), coalesce(last_heartbeat, entrada) + interval '5 minutes') - entrada
               )
             ) / 60
           )::int
         ),
         last_heartbeat = least(now(), coalesce(last_heartbeat, entrada) + interval '5 minutes')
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

    -- 4. Calcular métricas actualizadas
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

    -- 6. Guardar minutos totales y XP combinada en perfiles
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

create or replace function public._expulsar_participante_interno(
  p_sala_id uuid,
  p_usuario_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol public.rol_sala;
  v_nuevo_admin uuid := null;
begin
  perform 1 from public.salas where id = p_sala_id for update;

  select rol into v_rol
    from public.participantes
   where sala_id = p_sala_id and perfil_id = p_usuario_id;

  if not found then
    return;
  end if;

  if v_rol = 'admin'
     and not exists (
       select 1 from public.participantes
        where sala_id = p_sala_id and perfil_id <> p_usuario_id and rol = 'admin'
     ) then
    select perfil_id into v_nuevo_admin
      from public.participantes
     where sala_id = p_sala_id and perfil_id <> p_usuario_id
     order by joined_at asc
     limit 1;

    if v_nuevo_admin is not null then
      update public.participantes
         set rol = 'admin'
       where sala_id = p_sala_id and perfil_id = v_nuevo_admin;
    else
      update public.salas set activa = false where id = p_sala_id;
    end if;
  end if;

  delete from public.participantes
   where sala_id = p_sala_id and perfil_id = p_usuario_id;
end;
$$;

create or replace function public.limpiar_sesiones_inactivas(
  p_timeout_minutos int default 5
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_corte timestamptz := now() - make_interval(mins => greatest(p_timeout_minutos, 1));
  v_sesiones_cerradas int := 0;
  v_participantes_expulsados int := 0;
  v_rec record;
begin
  -- 1. Cerrar sesiones abiertas cuyo último latido excede el umbral y acreditar sus minutos
  with cerradas as (
    update public.sesiones s
       set salida = coalesce(s.last_heartbeat, s.entrada),
           minutos = greatest(
             0,
             floor(extract(epoch from (coalesce(s.last_heartbeat, s.entrada) - s.entrada)) / 60)::int
           )
     where s.salida is null
       and coalesce(s.last_heartbeat, s.entrada) < v_corte
    returning s.user_id, s.minutos
  ),
  por_usuario as (
    select user_id, sum(minutos)::int as total_minutos
      from cerradas
     group by user_id
  ),
  actualizados as (
    update public.perfiles p
       set minutos_totales = coalesce(p.minutos_totales, 0) + u.total_minutos,
           puntos_experiencia = coalesce(p.puntos_experiencia, 0) + u.total_minutos
      from por_usuario u
     where p.id = u.user_id
       and u.total_minutos > 0
  )
  select count(*)::int into v_sesiones_cerradas from cerradas;

  -- 2. Expulsar participantes sin sesión abierta y sin actividad reciente
  --    (deja el margen de p_timeout_minutos a quien está en ModalSalidaSala descargando)
  for v_rec in
    select p.sala_id, p.perfil_id
      from public.participantes p
     where p.joined_at < v_corte
       and not exists (
         select 1
           from public.sesiones s
          where s.sala_id = p.sala_id
            and s.user_id = p.perfil_id
            and (s.salida is null or s.salida >= v_corte)
       )
  loop
    perform public._expulsar_participante_interno(v_rec.sala_id, v_rec.perfil_id);
    v_participantes_expulsados := v_participantes_expulsados + 1;
  end loop;

  return jsonb_build_object(
    'sesiones_cerradas', v_sesiones_cerradas,
    'participantes_expulsados', v_participantes_expulsados
  );
end;
$$;

-- Permisos
revoke execute on function public.latido_sesion(uuid) from public, anon;
grant execute on function public.latido_sesion(uuid) to authenticated;

revoke execute on function public._expulsar_participante_interno(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.limpiar_sesiones_inactivas(int) from public, anon, authenticated;