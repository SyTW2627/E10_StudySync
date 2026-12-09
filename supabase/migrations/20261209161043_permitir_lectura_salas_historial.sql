-- Permite leer el nombre y asignatura de una sala si el usuario tiene
-- sesiones registradas en ella, aunque ya haya salido o esté inactiva (activa = false).
create or replace function public.ha_estado_en_sala(p_sala_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.sesiones
     where sala_id = p_sala_id and user_id = (select auth.uid())
  );
$$;

revoke execute on function public.ha_estado_en_sala(uuid) from public, anon;
grant execute on function public.ha_estado_en_sala(uuid) to authenticated;

drop policy if exists "salas_lectura" on public.salas;
create policy "salas_lectura" on public.salas
  for select to authenticated
  using (
    (tipo = 'publica' and activa)
    or creator_id = (select auth.uid())
    or public.es_participante(id)
    or public.ha_estado_en_sala(id)
  );