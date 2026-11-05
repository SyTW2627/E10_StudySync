create or replace function public.unirse_sala(
  p_sala_id uuid,
  p_password text default null
)
returns void
language plpgsql
security definer
as $$
declare
  v_user_id uuid;
  v_sala record;
  v_participantes_actuales int;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  select * into v_sala 
  from public.salas 
  where id = p_sala_id 
  for update;

  if not found then
    raise exception 'La sala no existe' using errcode = 'SL004';
  end if;

  if v_sala.tipo = 'privada' then
    if p_password is null or v_sala.password_hash != p_password then
      raise exception 'Contraseña incorrecta' using errcode = 'SL003';
    end if;
  end if;

  if exists (
    select 1 from public.participantes 
    where sala_id = p_sala_id and perfil_id = v_user_id
  ) then
    return;
  end if;

  select count(*) into v_participantes_actuales 
  from public.participantes 
  where sala_id = p_sala_id;

  if v_participantes_actuales >= v_sala.limite_usuarios then
    raise exception 'La sala está llena' using errcode = 'SL001';
  end if;

  insert into public.participantes (sala_id, perfil_id, rol)
  values (p_sala_id, v_user_id, 'miembro');

end;
$$;