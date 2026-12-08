-- Migración: endurecer las funciones security definer
--
--  * Fuera la versión antigua de crear_sala (20261111151223, firma con boolean). Nunca se borró,
--    hacía referencia a columnas que ya no existen y cualquiera podía ejecutarla.
--  * crear_sala, unirse_sala_por_codigo y las funciones del Pomodoro eran security definer sin
--    search_path fijo: dependían del search_path de quien las llamaba. Ahora usan
--    search_path = '' y nombres completos (extensions.crypt, public.salas...).
--  * unirse_sala_por_codigo no bloqueaba la sala: dos personas entrando a la vez por la última
--    plaza podían pasar las dos la comprobación de aforo. Ahora bloquea la fila con FOR UPDATE,
--    igual que unirse_sala.
--  * Nadie sin sesión (anon) puede ejecutarlas.

-- ---------------------------------------------------------------------------
-- 1. Versión antigua de crear_sala
-- ---------------------------------------------------------------------------
drop function if exists public.crear_sala(text, text, bigint, boolean, text, integer, integer);

-- ---------------------------------------------------------------------------
-- 2. crear_sala con search_path vacío (misma firma y comportamiento)
-- ---------------------------------------------------------------------------
create or replace function public.crear_sala(
    p_nombre                  text,
    p_descripcion             text,
    p_asignatura_id           bigint,
    p_tipo                    text,
    p_limite_usuarios         smallint,
    p_password                text     default null,
    p_pomodoro_estudio        smallint default 25,
    p_pomodoro_descanso_corto smallint default 5,
    p_pomodoro_descanso_largo smallint default 15
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id            uuid;
    v_asignatura_existe  boolean;
    v_sala_id            uuid;
    v_password_hash      text;
    v_codigo             text;
begin
    v_user_id := auth.uid();
    if v_user_id is null then
        raise exception 'Sin sesión' using errcode = 'SL000';
    end if;

    if p_nombre is null or length(trim(p_nombre)) = 0 then
        raise exception 'Datos no válidos: el nombre de la sala no puede estar vacío' using errcode = 'SL005';
    end if;

    if p_limite_usuarios < 2 or p_limite_usuarios > 50 then
        raise exception 'Datos no válidos: el límite de usuarios debe estar entre 2 y 50' using errcode = 'SL005';
    end if;

    if p_tipo = 'privada' and (p_password is null or length(trim(p_password)) = 0) then
        raise exception 'Datos no válidos: una sala privada requiere contraseña' using errcode = 'SL005';
    end if;

    if p_pomodoro_estudio < 1 or p_pomodoro_estudio > 180 then
        raise exception 'Datos no válidos: minutos de estudio deben estar entre 1 y 180' using errcode = 'SL005';
    end if;

    if p_pomodoro_descanso_corto < 1 or p_pomodoro_descanso_corto > 60 then
        raise exception 'Datos no válidos: descanso corto debe estar entre 1 y 60' using errcode = 'SL005';
    end if;

    if p_pomodoro_descanso_largo < 1 or p_pomodoro_descanso_largo > 120 then
        raise exception 'Datos no válidos: descanso largo debe estar entre 1 y 120' using errcode = 'SL005';
    end if;

    select exists (select 1 from public.asignaturas where id = p_asignatura_id)
      into v_asignatura_existe;
    if not v_asignatura_existe then
        raise exception 'Asignatura inexistente' using errcode = 'SL006';
    end if;

    if p_tipo = 'privada' then
        v_password_hash := extensions.crypt(p_password, extensions.gen_salt('bf'));
        loop
            v_codigo := upper(substring(replace(encode(extensions.gen_random_bytes(5), 'base64'), '/', 'X'), 1, 7));
            exit when not exists (select 1 from public.salas where codigo_acceso = v_codigo);
        end loop;
    end if;

    insert into public.salas (creator_id, asignatura_id, nombre, descripcion, tipo, password_hash, codigo_acceso, limite_usuarios)
    values (v_user_id, p_asignatura_id, trim(p_nombre), trim(p_descripcion), p_tipo::public.tipo_sala, v_password_hash, v_codigo, p_limite_usuarios)
    returning id into v_sala_id;

    insert into public.participantes (sala_id, perfil_id, rol)
    values (v_sala_id, v_user_id, 'admin')
    on conflict do nothing;

    insert into public.pomodoro (sala_id, minutos_estudio, minutos_descanso_corto, minutos_descanso_largo)
    values (v_sala_id, p_pomodoro_estudio, p_pomodoro_descanso_corto, p_pomodoro_descanso_largo)
    on conflict do nothing;

    return v_sala_id;
end;
$$;

revoke execute on function public.crear_sala(text, text, bigint, text, smallint, text, smallint, smallint, smallint) from public, anon;
grant execute on function public.crear_sala(text, text, bigint, text, smallint, text, smallint, smallint, smallint) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. unirse_sala_por_codigo: bloquea la sala antes de contar el aforo
-- ---------------------------------------------------------------------------
create or replace function public.unirse_sala_por_codigo(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id  uuid;
    v_sala     record;
    v_count    int;
begin
    v_user_id := auth.uid();
    if v_user_id is null then
        raise exception 'Sin sesión' using errcode = 'SL000';
    end if;

    -- FOR UPDATE: dos personas que entran a la vez por la última plaza se atienden de una en una
    select id, activa, tipo, limite_usuarios
      into v_sala
      from public.salas
     where codigo_acceso = upper(trim(p_codigo))
       for update;

    if not found then
        raise exception 'Código inválido' using errcode = 'SL010';
    end if;

    if not v_sala.activa then
        raise exception 'La sala no está activa' using errcode = 'SL010';
    end if;

    if exists (
        select 1 from public.participantes
         where sala_id = v_sala.id and perfil_id = v_user_id
    ) then
        return jsonb_build_object('sala_id', v_sala.id);
    end if;

    select count(*) into v_count
      from public.participantes
     where sala_id = v_sala.id;

    if v_count >= v_sala.limite_usuarios then
        raise exception 'Sala llena' using errcode = 'SL011';
    end if;

    insert into public.participantes (sala_id, perfil_id, rol)
    values (v_sala.id, v_user_id, 'miembro');

    return jsonb_build_object('sala_id', v_sala.id);
end;
$$;

revoke execute on function public.unirse_sala_por_codigo(text) from public, anon;
grant execute on function public.unirse_sala_por_codigo(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Funciones del Pomodoro: ya usan nombres completos, solo falta fijar el search_path
-- ---------------------------------------------------------------------------
alter function public.iniciar_pomodoro(uuid) set search_path = '';
alter function public.pausar_pomodoro(uuid) set search_path = '';
alter function public.saltar_fase_pomodoro(uuid) set search_path = '';

revoke execute on function public.iniciar_pomodoro(uuid) from public, anon;
revoke execute on function public.pausar_pomodoro(uuid) from public, anon;
revoke execute on function public.saltar_fase_pomodoro(uuid) from public, anon;
grant execute on function public.iniciar_pomodoro(uuid) to authenticated;
grant execute on function public.pausar_pomodoro(uuid) to authenticated;
grant execute on function public.saltar_fase_pomodoro(uuid) to authenticated;
