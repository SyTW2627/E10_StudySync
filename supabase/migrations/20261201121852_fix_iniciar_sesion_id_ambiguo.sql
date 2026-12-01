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
    update public.perfiles p
       set minutos_totales = coalesce(p.minutos_totales, 0) + v_minutos_recuperados,
           puntos_experiencia = coalesce(p.puntos_experiencia, 0) + v_minutos_recuperados
     where p.id = v_usuario;
  end if;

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