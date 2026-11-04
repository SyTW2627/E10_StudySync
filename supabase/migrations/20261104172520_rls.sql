-- Migración: rls (SCRUM-9) - políticas de seguridad de todas las tablas
-- Debe ser la ÚLTIMA migración de tablas: se aplica con todas las tablas ya creadas.
-- Las políticas de grados y asignaturas ya las puso Saray en su migración.
--
-- Reglas generales:
--  * Todas las políticas son para el rol authenticated (usuarios con sesión).
--  * Se escribe (select auth.uid()) y no auth.uid() a secas: Postgres lo evalúa
--    una vez por consulta y no una vez por fila.
--  * Las políticas no limitan columnas: eso se hace con permisos por columna
--    (grant update (...)) para que nadie pueda, por ejemplo, ponerse rol = 'admin'.
--  * Lo que crean los triggers y las funciones security definer (perfiles,
--    participantes, pomodoro, notificaciones, logros) NO tiene política de insert:
--    un insert directo desde el cliente queda bloqueado.

-- ===========================================================================
-- Funciones auxiliares (security definer: se saltan el RLS y evitan recursión)
-- ===========================================================================
create or replace function public.es_participante(p_sala_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.participantes
     where sala_id = p_sala_id and perfil_id = (select auth.uid())
  );
$$;

-- Administrador de la sala: el creador o un participante con rol admin
create or replace function public.es_admin_sala(p_sala_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.participantes
            where sala_id = p_sala_id
              and perfil_id = (select auth.uid())
              and rol = 'admin'
         )
      or exists (
           select 1 from public.salas
            where id = p_sala_id and creator_id = (select auth.uid())
         );
$$;

revoke execute on function public.es_participante(uuid) from public, anon;
revoke execute on function public.es_admin_sala(uuid) from public, anon;
grant execute on function public.es_participante(uuid) to authenticated;
grant execute on function public.es_admin_sala(uuid) to authenticated;

-- Sin sesión (anon) solo se puede leer la lista de grados (la pide el registro)
revoke all on all tables in schema public from anon;
grant select on public.grados to anon;

-- ===========================================================================
-- PERFILES: lectura para todos con sesión; cada uno edita solo el suyo y solo
-- en columnas seguras. El alta la hace el trigger crear_perfil.
-- ===========================================================================
create policy "perfiles_lectura" on public.perfiles
  for select to authenticated using (true);

create policy "perfiles_edicion_propia" on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke update on public.perfiles from authenticated;
grant update (nombre, avatar_url, grado_id, curso, musica_url)
  on public.perfiles to authenticated;

-- ===========================================================================
-- SOLICITUDES DE PROFESOR (las políticas del administrador llegan con SCRUM-81)
-- ===========================================================================
create policy "solicitudes_lectura_propia" on public.solicitudes_profesor
  for select to authenticated using (user_id = (select auth.uid()));

create policy "solicitudes_alta_propia" on public.solicitudes_profesor
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and estado = 'pendiente'
    and revisado_por is null
  );

revoke insert, update on public.solicitudes_profesor from authenticated;
grant insert (user_id) on public.solicitudes_profesor to authenticated;

-- ===========================================================================
-- LOGROS: catálogo de solo lectura; los logros del usuario los da un trigger
-- ===========================================================================
create policy "logros_lectura" on public.logros
  for select to authenticated using (true);

create policy "usuario_logros_lectura_propia" on public.usuario_logros
  for select to authenticated using (user_id = (select auth.uid()));

-- ===========================================================================
-- AMISTADES
-- ===========================================================================
create policy "amistades_lectura" on public.amistades
  for select to authenticated
  using (
    solicitante_id = (select auth.uid())
    or receptor_id = (select auth.uid())
  );

create policy "amistades_solicitud" on public.amistades
  for insert to authenticated
  with check (
    solicitante_id = (select auth.uid())
    and estado = 'pendiente'
  );

-- Solo quien recibe la solicitud puede aceptarla o rechazarla
create policy "amistades_respuesta" on public.amistades
  for update to authenticated
  using (receptor_id = (select auth.uid()))
  with check (receptor_id = (select auth.uid()));

create policy "amistades_baja" on public.amistades
  for delete to authenticated
  using (
    solicitante_id = (select auth.uid())
    or receptor_id = (select auth.uid())
  );

revoke insert, update on public.amistades from authenticated;
grant insert (solicitante_id, receptor_id) on public.amistades to authenticated;
grant update (estado) on public.amistades to authenticated;

-- ===========================================================================
-- NOTIFICACIONES: las crean los triggers; el usuario las lee y las marca leídas
-- ===========================================================================
create policy "notificaciones_lectura_propia" on public.notificaciones
  for select to authenticated using (user_id = (select auth.uid()));

create policy "notificaciones_marcar_leida" on public.notificaciones
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "notificaciones_baja_propia" on public.notificaciones
  for delete to authenticated using (user_id = (select auth.uid()));

revoke update on public.notificaciones from authenticated;
grant update (leida) on public.notificaciones to authenticated;

-- ===========================================================================
-- FAVORITOS: cada usuario gestiona solo los suyos
-- ===========================================================================
create policy "fav_asignaturas_lectura" on public.favoritos_asignaturas
  for select to authenticated using (user_id = (select auth.uid()));
create policy "fav_asignaturas_alta" on public.favoritos_asignaturas
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "fav_asignaturas_baja" on public.favoritos_asignaturas
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "fav_salas_lectura" on public.favoritos_salas
  for select to authenticated using (perfil_id = (select auth.uid()));
create policy "fav_salas_alta" on public.favoritos_salas
  for insert to authenticated with check (perfil_id = (select auth.uid()));
create policy "fav_salas_baja" on public.favoritos_salas
  for delete to authenticated using (perfil_id = (select auth.uid()));

-- ===========================================================================
-- SALAS
-- Públicas y activas: las ve cualquiera con sesión. Privadas: solo el creador y
-- los participantes. password_hash NUNCA se puede leer desde el cliente
-- (permisos por columna): las consultas deben listar las columnas, sin select('*').
-- ===========================================================================
create policy "salas_lectura" on public.salas
  for select to authenticated
  using (
    (tipo = 'publica' and activa)
    or creator_id = (select auth.uid())
    or public.es_participante(id)
  );

create policy "salas_alta" on public.salas
  for insert to authenticated
  with check (creator_id = (select auth.uid()));

create policy "salas_edicion_creador" on public.salas
  for update to authenticated
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));

create policy "salas_baja_creador" on public.salas
  for delete to authenticated
  using (creator_id = (select auth.uid()));

revoke select, insert, update on public.salas from anon, authenticated;
grant select (id, creator_id, asignatura_id, nombre, descripcion, tipo,
              limite_usuarios, estado, verificada, activa, created_at)
  on public.salas to authenticated;
-- password_hash y verificada no se pueden fijar desde el cliente: las salas
-- privadas se crean con la función crear_sala (SCRUM-51 y 52), que hashea la
-- contraseña en el servidor.
grant insert (creator_id, asignatura_id, nombre, descripcion, tipo,
              limite_usuarios, estado)
  on public.salas to authenticated;
grant update (nombre, descripcion, limite_usuarios, estado, activa)
  on public.salas to authenticated;

-- ===========================================================================
-- PARTICIPANTES
-- Entrar en una sala lo hace unirse_sala (security definer), así que no hay
-- política de insert: un insert directo del cliente queda bloqueado.
-- ===========================================================================
create policy "participantes_lectura" on public.participantes
  for select to authenticated
  using (
    public.es_participante(sala_id)
    or exists (
      select 1 from public.salas s
       where s.id = participantes.sala_id and s.tipo = 'publica'
    )
  );

create policy "participantes_salir" on public.participantes
  for delete to authenticated
  using (perfil_id = (select auth.uid()));

-- ===========================================================================
-- POMODORO: lo ven los participantes y lo controla el administrador de la sala
-- ===========================================================================
create policy "pomodoro_lectura" on public.pomodoro
  for select to authenticated using (public.es_participante(sala_id));

create policy "pomodoro_control_admin" on public.pomodoro
  for update to authenticated
  using (public.es_admin_sala(sala_id))
  with check (public.es_admin_sala(sala_id));

revoke update on public.pomodoro from authenticated;
grant update (fase, minutos_estudio, minutos_descanso_corto, minutos_descanso_largo,
              en_marcha, inicio_ts, segundos_transcurridos, ciclo, updated_at)
  on public.pomodoro to authenticated;

-- ===========================================================================
-- MENSAJES: leer y escribir solo dentro de las salas en las que se participa
-- ===========================================================================
create policy "mensajes_lectura" on public.mensajes
  for select to authenticated using (public.es_participante(sala_id));

create policy "mensajes_envio" on public.mensajes
  for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and public.es_participante(sala_id)
  );

-- ===========================================================================
-- PIZARRAS: cualquier participante puede verla y dibujar
-- ===========================================================================
create policy "pizarras_lectura" on public.pizarras
  for select to authenticated using (public.es_participante(sala_id));

create policy "pizarras_alta" on public.pizarras
  for insert to authenticated with check (public.es_participante(sala_id));

create policy "pizarras_edicion" on public.pizarras
  for update to authenticated
  using (public.es_participante(sala_id))
  with check (public.es_participante(sala_id));

revoke update on public.pizarras from authenticated;
grant update (estado_dibujo, updated_at) on public.pizarras to authenticated;

-- ===========================================================================
-- FICHEROS: los participantes de la sala los ven y los suben; los borra quien
-- los subió o el administrador de la sala
-- ===========================================================================
create policy "ficheros_lectura" on public.ficheros
  for select to authenticated using (public.es_participante(sala_id));

create policy "ficheros_alta" on public.ficheros
  for insert to authenticated
  with check (
    subido_por = (select auth.uid())
    and public.es_participante(sala_id)
  );

create policy "ficheros_baja" on public.ficheros
  for delete to authenticated
  using (
    subido_por = (select auth.uid())
    or public.es_admin_sala(sala_id)
  );

-- ===========================================================================
-- SESIONES: cada usuario ve y gestiona solo las suyas. Solo puede abrirlas y
-- cerrarlas; los minutos los calcula el trigger.
-- ===========================================================================
create policy "sesiones_lectura_propia" on public.sesiones
  for select to authenticated using (user_id = (select auth.uid()));

create policy "sesiones_alta_propia" on public.sesiones
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (sala_id is null or public.es_participante(sala_id))
  );

create policy "sesiones_cierre_propio" on public.sesiones
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke insert, update on public.sesiones from authenticated;
grant insert (user_id, sala_id) on public.sesiones to authenticated;
grant update (salida, last_heartbeat) on public.sesiones to authenticated;

-- ===========================================================================
-- RED DE SEGURIDAD: RLS activado en todas las tablas (no hace nada si ya lo está)
-- ===========================================================================
alter table public.grados                enable row level security;
alter table public.asignaturas           enable row level security;
alter table public.perfiles              enable row level security;
alter table public.solicitudes_profesor  enable row level security;
alter table public.logros                enable row level security;
alter table public.usuario_logros        enable row level security;
alter table public.amistades             enable row level security;
alter table public.notificaciones        enable row level security;
alter table public.favoritos_asignaturas enable row level security;
alter table public.salas                 enable row level security;
alter table public.favoritos_salas       enable row level security;
alter table public.participantes         enable row level security;
alter table public.pomodoro              enable row level security;
alter table public.mensajes              enable row level security;
alter table public.pizarras              enable row level security;
alter table public.ficheros              enable row level security;
alter table public.sesiones              enable row level security;