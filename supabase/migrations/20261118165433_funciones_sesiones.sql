-- ===========================================================================
-- Lectura de historial propio en sesiones (escritura solo vía RPC)
-- ===========================================================================
alter table public.sesiones enable row level security;

grant select on public.sesiones to authenticated;
revoke insert, update, delete on public.sesiones from authenticated;

drop policy if exists "sesiones_ver_propias" on public.sesiones;
create policy "sesiones_ver_propias" on public.sesiones
  for select to authenticated
  using (auth.uid() = user_id);

-- ===========================================================================
-- iniciar_sesion_sala: abre (o reutiliza) la sesión activa del usuario en la sala
-- ===========================================================================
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
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  -- Si ya tiene una sesión abierta en esta sala (recargas / dev), la reutilizamos
  select s.id, s.entrada
    into v_sesion_id, v_entrada
    from public.sesiones s
   where s.user_id = v_usuario
     and s.sala_id = p_sala_id
     and s.salida is null
   order by s.entrada desc
   limit 1;

  if v_sesion_id is null then
    insert into public.sesiones as s (user_id, sala_id, last_heartbeat)
    values (v_usuario, p_sala_id, now())
    returning s.id, s.entrada into v_sesion_id, v_entrada;
  end if;

  return query select v_sesion_id, v_entrada;
end;
$$;

-- ===========================================================================
-- finalizar_sesion_sala: cierra la sesión y devuelve los minutos calculados en BD
-- ===========================================================================
create or replace function public.finalizar_sesion_sala(p_sesion_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_minutos int;
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  update public.sesiones
     set salida = now(),
         minutos = greatest(0, floor(extract(epoch from (now() - entrada)) / 60)::int),
         last_heartbeat = now()
   where id = p_sesion_id
     and user_id = v_usuario
     and salida is null
  returning minutos into v_minutos;

  return coalesce(v_minutos, 0);
end;
$$;

revoke execute on function public.iniciar_sesion_sala(uuid) from public, anon;
revoke execute on function public.finalizar_sesion_sala(uuid) from public, anon;
grant execute on function public.iniciar_sesion_sala(uuid) to authenticated;
grant execute on function public.finalizar_sesion_sala(uuid) to authenticated;