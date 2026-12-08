-- Migración: roles y solicitudes de profesor
--
-- Problemas que arregla:
--  * 20261130194803 daba UPDATE (rol) sobre perfiles a todos los usuarios con sesión. Como la
--    política perfiles_edicion_propia deja editar el perfil propio, cualquiera podía ponerse
--    rol = 'admin' desde el navegador.
--  * Los administradores no tenían política SELECT sobre solicitudes_profesor: el panel solo
--    mostraba sus propias solicitudes y el UPDATE de la aprobación no tocaba ninguna fila
--    (sin error), aunque el rol del usuario sí cambiaba.
--  * Al aprobar nunca se marcaba profesor_verificado.
--
-- Ahora aprobar y rechazar lo hacen dos funciones (security definer) que comprueban que quien
-- llama es administrador y cambian la solicitud y el perfil en la misma transacción.

-- ---------------------------------------------------------------------------
-- 1. Quitar los permisos y políticas que abrían el agujero
-- ---------------------------------------------------------------------------
revoke update (rol) on public.perfiles from authenticated;
revoke update (estado, revisado_por) on public.solicitudes_profesor from authenticated;

drop policy if exists "admins pueden actualizar rol en perfiles" on public.perfiles;
drop policy if exists "admins pueden actualizar solicitudes_profesor" on public.solicitudes_profesor;

-- ---------------------------------------------------------------------------
-- 2. ¿Es administrador de la aplicación quien llama?
--    security definer para poder usarla en políticas sin recursión
-- ---------------------------------------------------------------------------
create or replace function public.es_admin_app()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
     where id = (select auth.uid())
       and rol = 'admin'
  );
$$;

revoke execute on function public.es_admin_app() from public, anon;
grant execute on function public.es_admin_app() to authenticated;

-- Los administradores ven todas las solicitudes (cada usuario sigue viendo las suyas)
drop policy if exists "solicitudes_lectura_admin" on public.solicitudes_profesor;
create policy "solicitudes_lectura_admin" on public.solicitudes_profesor
  for select to authenticated
  using ((select public.es_admin_app()));

-- ---------------------------------------------------------------------------
-- 3. Aprobar una solicitud: la marca aprobada y verifica al profesor
-- ---------------------------------------------------------------------------
create or replace function public.aprobar_solicitud_profesor(p_solicitud_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_usuario uuid;
begin
  if v_admin is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  if not public.es_admin_app() then
    raise exception 'Solo un administrador puede revisar solicitudes' using errcode = 'SL007';
  end if;

  update public.solicitudes_profesor
     set estado = 'aprobada',
         revisado_por = v_admin
   where id = p_solicitud_id
     and estado = 'pendiente'
  returning user_id into v_usuario;

  if v_usuario is null then
    raise exception 'La solicitud no existe o ya está revisada' using errcode = 'SL004';
  end if;

  -- Un administrador que pide ser profesor no pierde su rol
  update public.perfiles
     set rol = case when rol = 'admin' then rol else 'profesor' end,
         profesor_verificado = true
   where id = v_usuario;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Rechazar una solicitud
-- ---------------------------------------------------------------------------
create or replace function public.rechazar_solicitud_profesor(p_solicitud_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
begin
  if v_admin is null then
    raise exception 'No autenticado' using errcode = 'SL000';
  end if;

  if not public.es_admin_app() then
    raise exception 'Solo un administrador puede revisar solicitudes' using errcode = 'SL007';
  end if;

  update public.solicitudes_profesor
     set estado = 'rechazada',
         revisado_por = v_admin
   where id = p_solicitud_id
     and estado = 'pendiente';

  if not found then
    raise exception 'La solicitud no existe o ya está revisada' using errcode = 'SL004';
  end if;
end;
$$;

revoke execute on function public.aprobar_solicitud_profesor(uuid) from public, anon;
revoke execute on function public.rechazar_solicitud_profesor(uuid) from public, anon;
grant execute on function public.aprobar_solicitud_profesor(uuid) to authenticated;
grant execute on function public.rechazar_solicitud_profesor(uuid) to authenticated;
