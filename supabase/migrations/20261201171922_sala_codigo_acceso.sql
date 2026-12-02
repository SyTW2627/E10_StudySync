-- 1. Columna e índice
ALTER TABLE public.salas ADD COLUMN IF NOT EXISTS codigo_acceso text UNIQUE;
CREATE INDEX IF NOT EXISTS salas_codigo_acceso_idx
  ON public.salas (codigo_acceso) WHERE codigo_acceso IS NOT NULL;

-- 2. crear_sala (añadimos la generación del código)
CREATE OR REPLACE FUNCTION public.crear_sala(
    p_nombre               text,
    p_descripcion          text,
    p_asignatura_id        bigint,
    p_tipo                 text,
    p_limite_usuarios      smallint,
    p_password             text    DEFAULT NULL,
    p_pomodoro_estudio     smallint DEFAULT 25,
    p_pomodoro_descanso_corto  smallint DEFAULT 5,
    p_pomodoro_descanso_largo  smallint DEFAULT 15
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id           uuid;
    v_asignatura_existe boolean;
    v_sala_id           uuid;
    v_password_hash     text;
    v_codigo            text;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Sin sesión' USING ERRCODE = 'SL000';
    END IF;

    IF p_nombre IS NULL OR length(trim(p_nombre)) = 0 THEN
        RAISE EXCEPTION 'Datos no válidos: el nombre de la sala no puede estar vacío' USING ERRCODE = 'SL005';
    END IF;

    IF p_limite_usuarios < 2 OR p_limite_usuarios > 50 THEN
        RAISE EXCEPTION 'Datos no válidos: el límite de usuarios debe estar entre 2 y 50' USING ERRCODE = 'SL005';
    END IF;

    IF p_tipo = 'privada' AND (p_password IS NULL OR length(trim(p_password)) = 0) THEN
        RAISE EXCEPTION 'Datos no válidos: una sala privada requiere contraseña' USING ERRCODE = 'SL005';
    END IF;

    IF p_pomodoro_estudio < 1 OR p_pomodoro_estudio > 180 THEN
        RAISE EXCEPTION 'Datos no válidos: minutos de estudio deben estar entre 1 y 180' USING ERRCODE = 'SL005';
    END IF;

    IF p_pomodoro_descanso_corto < 1 OR p_pomodoro_descanso_corto > 60 THEN
        RAISE EXCEPTION 'Datos no válidos: descanso corto debe estar entre 1 y 60' USING ERRCODE = 'SL005';
    END IF;

    IF p_pomodoro_descanso_largo < 1 OR p_pomodoro_descanso_largo > 120 THEN
        RAISE EXCEPTION 'Datos no válidos: descanso largo debe estar entre 1 y 120' USING ERRCODE = 'SL005';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.asignaturas WHERE id = p_asignatura_id
    ) INTO v_asignatura_existe;

    IF NOT v_asignatura_existe THEN
        RAISE EXCEPTION 'Asignatura inexistente' USING ERRCODE = 'SL006';
    END IF;

    IF p_tipo = 'privada' THEN
        v_password_hash := crypt(p_password, gen_salt('bf'));
        LOOP
            v_codigo := upper(substring(
                replace(encode(gen_random_bytes(5), 'base64'), '/', 'X'), 1, 7
            ));
            EXIT WHEN NOT EXISTS (
                SELECT 1 FROM public.salas WHERE codigo_acceso = v_codigo
            );
        END LOOP;
    END IF;

    INSERT INTO public.salas (
        creator_id, asignatura_id, nombre, descripcion,
        tipo, password_hash, codigo_acceso, limite_usuarios
    ) VALUES (
        v_user_id, p_asignatura_id, trim(p_nombre), trim(p_descripcion),
        p_tipo::public.tipo_sala, v_password_hash, v_codigo, p_limite_usuarios
    ) RETURNING id INTO v_sala_id;

    INSERT INTO public.participantes (sala_id, perfil_id, rol)
    VALUES (v_sala_id, v_user_id, 'admin');

    INSERT INTO public.pomodoro (
        sala_id, minutos_estudio, minutos_descanso_corto, minutos_descanso_largo
    ) VALUES (
        v_sala_id, p_pomodoro_estudio, p_pomodoro_descanso_corto, p_pomodoro_descanso_largo
    );

    RETURN v_sala_id;
END;
$$;

-- 3. Nueva función para unirse por código
CREATE OR REPLACE FUNCTION public.unirse_sala_por_codigo(p_codigo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id  uuid;
    v_sala     record;
    v_count    int;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Sin sesión' USING ERRCODE = 'SL000';
    END IF;

    SELECT id, activa, tipo, limite_usuarios
    INTO v_sala
    FROM public.salas
    WHERE codigo_acceso = upper(trim(p_codigo));

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Código inválido' USING ERRCODE = 'SL010';
    END IF;

    IF NOT v_sala.activa THEN
        RAISE EXCEPTION 'La sala no está activa' USING ERRCODE = 'SL010';
    END IF;

    -- Comprobar si ya es participante
    IF EXISTS (
        SELECT 1 FROM public.participantes
        WHERE sala_id = v_sala.id AND perfil_id = v_user_id
    ) THEN
        RETURN jsonb_build_object('sala_id', v_sala.id);
    END IF;

    -- Comprobar aforo
    SELECT count(*) INTO v_count
    FROM public.participantes WHERE sala_id = v_sala.id;

    IF v_count >= v_sala.limite_usuarios THEN
        RAISE EXCEPTION 'Sala llena' USING ERRCODE = 'SL011';
    END IF;

    INSERT INTO public.participantes (sala_id, perfil_id, rol)
    VALUES (v_sala.id, v_user_id, 'miembro');

    RETURN jsonb_build_object('sala_id', v_sala.id);
END;
$$;