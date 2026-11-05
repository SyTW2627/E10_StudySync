create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.perfiles (id, nombre, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil();


create or replace function public.alta_sala()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.pomodoro (sala_id)
  values (new.id);

  insert into public.participantes (sala_id, perfil_id, rol)
  values (new.id, new.creator_id, 'admin');
  
  return new;
end;
$$;

create trigger on_sala_created
  after insert on public.salas
  for each row execute function public.alta_sala();