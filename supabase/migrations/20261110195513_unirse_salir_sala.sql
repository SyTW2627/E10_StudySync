-- Migración: unirse_sala y salir_sala (SCRUM-51 y SCRUM-59)
-- Se puede aplicar aunque las versiones anteriores ya estén en el proyecto (create or replace).
--
-- Códigos de error (el cliente los lee en error.code):
--   SL000 no hay sesión   SL001 sala llena   SL003 contraseña incorrecta   SL004 sala no disponible

-- ===========================================================================
-- unirse_sala: entrar en una sala (pública, o privada con contraseña)
-- ===========================================================================
create or replace function public.unirse_sala(
  p_sala_id uuid,
  p_password text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_sala public.salas%rowtype;
  v_ocupados int;
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  -- Bloquea la fila de la sala hasta el final de la transacción: dos personas que entran a la
  -- vez por la última plaza se atienden de una en una
  select * into v_sala
    from public.salas
   where id = p_sala_id
   for update;

  -- Una sala desactivada no admite a nadie (por ejemplo, la que se quedó sin administrador)
  if not found or not v_sala.activa then
    raise exception 'La sala no existe o no está disponible' using errcode = 'SL004';
  end if;

  -- Quien ya está dentro no repite nada ni necesita la contraseña otra vez (recargas, enlaces)
  if exists (
    select 1 from public.participantes
     where sala_id = p_sala_id and perfil_id = v_usuario
  ) then
    return;
  end if;

  -- La contraseña se guarda como hash (lo crea crear_sala): se compara con crypt, nunca con =
  if v_sala.tipo = 'privada' then
    if p_password is null
       or v_sala.password_hash is distinct from extensions.crypt(p_password, v_sala.password_hash) then
      raise exception 'Contraseña incorrecta' using errcode = 'SL003';
    end if;
  end if;

  select count(*) into v_ocupados
    from public.participantes
   where sala_id = p_sala_id;

  if v_ocupados >= v_sala.limite_usuarios then
    raise exception 'La sala está llena' using errcode = 'SL001';
  end if;

  insert into public.participantes (sala_id, perfil_id, rol)
  values (p_sala_id, v_usuario, 'miembro');
end;
$$;

-- ===========================================================================
-- salir_sala: salir de una sala. Si se va el administrador, pasa el cargo al participante más
-- antiguo; si no queda nadie, la sala se desactiva. Devuelve el nuevo administrador (o null).
-- ===========================================================================
create or replace function public.salir_sala(p_sala_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_rol public.rol_sala;
  v_nuevo_admin uuid := null;
begin
  if v_usuario is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  perform 1 from public.salas where id = p_sala_id for update;

  select rol into v_rol
    from public.participantes
   where sala_id = p_sala_id and perfil_id = v_usuario;

  -- No estaba dentro: no hay nada que hacer
  if not found then
    return null;
  end if;

  -- Solo hace falta nombrar un nuevo administrador si el que se va era el único
  if v_rol = 'admin'
     and not exists (
       select 1 from public.participantes
        where sala_id = p_sala_id and perfil_id <> v_usuario and rol = 'admin'
     ) then
    select perfil_id into v_nuevo_admin
      from public.participantes
     where sala_id = p_sala_id and perfil_id <> v_usuario
     order by joined_at asc
     limit 1;

    if v_nuevo_admin is not null then
      update public.participantes
         set rol = 'admin'
       where sala_id = p_sala_id and perfil_id = v_nuevo_admin;
    else
      -- Se va el último: la sala se desactiva
      update public.salas set activa = false where id = p_sala_id;
    end if;
  end if;

  delete from public.participantes
   where sala_id = p_sala_id and perfil_id = v_usuario;

  return v_nuevo_admin;
end;
$$;

-- Solo usuarios con sesión pueden llamarlas
revoke execute on function public.unirse_sala(uuid, text) from public, anon;
revoke execute on function public.salir_sala(uuid) from public, anon;
grant execute on function public.unirse_sala(uuid, text) to authenticated;
grant execute on function public.salir_sala(uuid) to authenticated;

-- Un solo camino para salir: borrar la fila directamente se saltaría el traspaso del cargo
-- de administrador y dejaría salas sin administrador
drop policy if exists "participantes_salir" on public.participantes;
revoke delete on public.participantes from authenticated;