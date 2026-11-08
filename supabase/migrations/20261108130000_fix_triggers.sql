-- Migración: triggers de alta (crear_perfil y alta_sala)
-- Fichero: supabase/migrations/<fecha-hora>_triggers.sql
-- Se puede aplicar aunque ya hayas pegado el SQL a mano en el panel: es idempotente
-- (create or replace y drop trigger if exists).

-- ===========================================================================
-- 1. Alta de usuario: crea su fila en perfiles
-- ===========================================================================
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, avatar_url)
  values (
    new.id,
    -- 'nombre' es la clave que envía registrar() en el paso 1 del registro;
    -- 'full_name' la usan otros proveedores. Si no hay ninguna, el correo, y si
    -- tampoco hay correo, un nombre genérico (perfiles.nombre no admite nulos).
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'nombre'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Usuario'
    ),
    nullif(new.raw_user_meta_data->>'avatar_url', '')
  )
  on conflict (id) do nothing;

  -- OPCIONAL: impedir cuentas que no sean de la ULL a nivel de base de datos.
  -- registrar() ya lo comprueba, pero cualquiera puede llamar a la API de Supabase Auth
  -- directamente con la clave pública. Descomentar solo si se quiere forzar; entonces
  -- los usuarios de prueba creados a mano en el panel también tienen que ser @ull.es.
  -- if new.email is null or lower(new.email) !~ '@(ull\.es|ull\.edu\.es)$' then
  --   raise exception 'Solo se permiten correos de la ULL';
  -- end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- ===========================================================================
-- 2. Alta de sala: crea su Pomodoro y mete al creador como administrador
-- ===========================================================================
create or replace function public.alta_sala()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.pomodoro (sala_id)
  values (new.id);

  insert into public.participantes (sala_id, perfil_id, rol)
  values (new.id, new.creator_id, 'admin');

  return new;
end;
$$;

drop trigger if exists on_sala_created on public.salas;
create trigger on_sala_created
  after insert on public.salas
  for each row execute function public.alta_sala();

-- Los triggers los dispara Postgres solo: nadie tiene que poder llamar a estas
-- funciones por la API (/rest/v1/rpc), que es lo que avisa el Security Advisor
revoke execute on function public.crear_perfil() from public, anon, authenticated;
revoke execute on function public.alta_sala() from public, anon, authenticated;

-- ===========================================================================
-- 3. Usuarios que ya existían antes del trigger y se quedaron sin perfil
-- ===========================================================================
insert into public.perfiles (id, nombre)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data->>'nombre'), ''),
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Usuario'
  )
from auth.users u
where not exists (select 1 from public.perfiles p where p.id = u.id);