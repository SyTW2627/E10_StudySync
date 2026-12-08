-- Migración: sesiones de estudio, XP y limpieza automática
--
-- Problemas que arregla:
--  * minutos_totales se sumaba dos veces: el trigger trigger_cerrar_sesion (20261105144928)
--    sumaba los minutos al cerrar una sesión y, además, finalizar_sesion_sala,
--    iniciar_sesion_sala y limpiar_sesiones_inactivas los vuelven a sumar.
--  * XP de más: iniciar_sesion_sala no comprobaba que el usuario estuviera dentro de la sala ni
--    que la sala estuviera activa, y permitía tener sesiones abiertas en varias salas a la vez
--    (cada una sumando minutos y XP). Además se podían crear y cerrar sesiones directamente
--    contra la tabla, saltándose las funciones.
--  * limpiar_sesiones_inactivas no la llamaba nadie: quien cerraba la pestaña seguía contando
--    como participante de la sala para siempre.
--  * Los amigos siempre salían desconectados: el RLS de sesiones solo deja leer las propias.
--    estado_amigos() devuelve, solo para tus amigos, si están estudiando ahora.

-- ---------------------------------------------------------------------------
-- 1. Fuera el trigger antiguo: los minutos los suman ya las funciones de cierre
-- ---------------------------------------------------------------------------
drop trigger if exists trigger_cerrar_sesion on public.sesiones;
drop function if exists public.cerrar_sesion();

-- ---------------------------------------------------------------------------
-- 2. Las sesiones solo se abren, mantienen y cierran con las funciones
--    (iniciar_sesion_sala, latido_sesion y finalizar_sesion_sala)
-- ---------------------------------------------------------------------------
drop policy if exists "sesiones_alta_propia" on public.sesiones;
drop policy if exists "sesiones_cierre_propio" on public.sesiones;
revoke insert, update, delete on public.sesiones from authenticated;

-- ---------------------------------------------------------------------------
-- 3. iniciar_sesion_sala: solo dentro de una sala activa y una sola sesión abierta a la vez
-- ---------------------------------------------------------------------------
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

  -- Atiende de una en una las llamadas del mismo usuario (dos pestañas a la vez)
  perform 1 from public.perfiles where perfiles.id = v_usuario for update;

  if not exists (
    select 1
      from public.participantes p
      join public.salas s on s.id = p.sala_id
     where p.sala_id = p_sala_id
       and p.perfil_id = v_usuario
       and s.activa
  ) then
    raise exception 'No estás dentro de esta sala o no está disponible' using errcode = 'SL004';
  end if;

  -- Cerrar las sesiones abiertas en otras salas (solo se estudia en una a la vez) y las de esta
  -- sala que quedaron colgadas tras cerrar la pestaña. Cuentan hasta su último latido.
  with cerradas as (
    update public.sesiones s
       set salida = coalesce(s.last_heartbeat, s.entrada),
           minutos = greatest(
             0,
             floor(extract(epoch from (coalesce(s.last_heartbeat, s.entrada) - s.entrada)) / 60)::int
           )
     where s.user_id = v_usuario
       and s.salida is null
       and (
         s.sala_id is distinct from p_sala_id
         or coalesce(s.last_heartbeat, s.entrada) < now() - interval '5 minutes'
       )
    returning s.minutos
  )
  select coalesce(sum(minutos), 0)::int
    into v_minutos_recuperados
    from cerradas;

  if v_minutos_recuperados > 0 then
    update public.perfiles
       set minutos_totales = coalesce(minutos_totales, 0) + v_minutos_recuperados,
           puntos_experiencia = coalesce(puntos_experiencia, 0) + v_minutos_recuperados
     where perfiles.id = v_usuario;
  end if;

  -- Reutilizar la sesión de esta sala si sigue viva (recarga de la página)
  select s.id, s.entrada
    into v_sesion_id, v_entrada
    from public.sesiones s
   where s.user_id = v_usuario
     and s.sala_id = p_sala_id
     and s.salida is null
   order by s.entrada desc
   limit 1;

  if v_sesion_id is not null then
    update public.sesiones s
       set last_heartbeat = now()
     where s.id = v_sesion_id;
  else
    insert into public.sesiones as s (user_id, sala_id, last_heartbeat)
    values (v_usuario, p_sala_id, now())
    returning s.id, s.entrada into v_sesion_id, v_entrada;
  end if;

  return query select v_sesion_id, v_entrada;
end;
$$;

revoke execute on function public.iniciar_sesion_sala(uuid) from public, anon;
grant execute on function public.iniciar_sesion_sala(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Limpieza automática cada minuto con pg_cron: cierra las sesiones sin latido desde hace
--    5 minutos y saca de la sala a quien ya no tiene sesión (traspasa el admin o desactiva la
--    sala; los ficheros de las salas desactivadas los borra el cron diario de Vercel)
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;

select cron.schedule(
  'limpiar-sesiones-inactivas',
  '* * * * *',
  $$select public.limpiar_sesiones_inactivas(5)$$
);

-- ---------------------------------------------------------------------------
-- 5. Estado de tus amigos: si están estudiando ahora, en qué sala (solo si es pública) y
--    cuándo se les vio por última vez. No expone nada de quien no es tu amigo.
-- ---------------------------------------------------------------------------
create or replace function public.estado_amigos()
returns table (
  amigo_id uuid,
  en_linea boolean,
  nombre_sala text,
  ultima_actividad timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with amigos as (
    select case
             when a.solicitante_id = (select auth.uid()) then a.receptor_id
             else a.solicitante_id
           end as id
      from public.amistades a
     where a.estado = 'aceptada'
       and (select auth.uid()) in (a.solicitante_id, a.receptor_id)
  )
  select am.id,
         abierta.sala_id is not null,
         case when sa.tipo = 'publica' then sa.nombre end,
         coalesce(abierta.last_heartbeat, ultima.salida)
    from amigos am
    left join lateral (
      select s.sala_id, s.last_heartbeat
        from public.sesiones s
       where s.user_id = am.id
         and s.salida is null
         and coalesce(s.last_heartbeat, s.entrada) >= now() - interval '5 minutes'
       order by s.entrada desc
       limit 1
    ) abierta on true
    left join public.salas sa on sa.id = abierta.sala_id
    left join lateral (
      select max(s.salida) as salida
        from public.sesiones s
       where s.user_id = am.id
    ) ultima on true;
$$;

revoke execute on function public.estado_amigos() from public, anon;
grant execute on function public.estado_amigos() to authenticated;
