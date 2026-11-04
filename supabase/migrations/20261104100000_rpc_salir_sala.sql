create or replace function public.salir_sala(
  p_sala_id uuid
)
returns void
language plpgsql
security definer
as $$
declare
  v_user_id uuid;
  v_rol_actual rol_en_sala;
  v_nuevo_admin_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  perform 1 from public.salas where id = p_sala_id for update;

  select rol into v_rol_actual
  from public.participantes
  where sala_id = p_sala_id and perfil_id = v_user_id;

  if not found then
    return;
  end if;

  if v_rol_actual = 'administrador' then
    select perfil_id into v_nuevo_admin_id
    from public.participantes
    where sala_id = p_sala_id and perfil_id != v_user_id
    order by joined_at asc
    limit 1;

    if v_nuevo_admin_id is not null then
      update public.participantes
      set rol = 'administrador'
      where sala_id = p_sala_id and perfil_id = v_nuevo_admin_id;
    else
      update public.salas
      set estado = 'oculta'
      where id = p_sala_id;
    end if;
  end if;

  delete from public.participantes
  where sala_id = p_sala_id and perfil_id = v_user_id;

end;
$$;