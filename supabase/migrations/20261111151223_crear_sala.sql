CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.crear_sala(
  p_nombre text,
  p_descripcion text,
  p_asignatura_id int8,
  p_es_privado boolean,
  p_password text DEFAULT NULL,
  p_pomodoro_trabajo integer DEFAULT 25,
  p_pomodoro_descanso integer DEFAULT 5
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id uuid;
    v_asignatura_existe boolean;
    v_sala_id uuid;
    v_password_hash text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sin sesion' USING ERRCODE = 'SL000';
  END IF;

  IF p_nombre IS NULL OR length(trim(p_nombre)) = 0 THEN
    RAISE EXCEPTION 'El nombre de la sala no puede ser vacio' USING ERRCODE = 'SL004';
  END IF;

  IF p_es_privado AND (p_password IS NULL OR length(trim(p_password)) = 0) THEN
    RAISE EXCEPTION 'Una sala privada requiere contraseña' USING ERRCODE = 'SL005';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.asignaturas WHERE id = p_asignatura_id
  ) INTO v_asignatura_existe;

  IF NOT v_asignatura_existe THEN
    RAISE EXCEPTION 'Asignatura inexistente' USING ERRCODE= 'SL006';
  END IF;

  IF p_es_privado THEN
    v_password_hash := crypt(p_password, gen_salt('bf'));
  ELSE
    v_password_hash := NULL;
  END IF;

  INSERT INTO public.salas (
    nombre,
    descripcion,
    asignatura_id,
    es_privada,
    password_hash,
    creador_id,
    pomodoro_trabajo,
    pomodoro_descanso
  ) VALUES (
    trim(p_nombre),
    trim(p_descripcion),
    p_asignatura_id,
    p_es_privado,
    v_password_hash,
    v_user_id,
    p_pomodoro_trabajo,
    p_pomodoro_descanso
  ) RETURNING id INTO v_sala_id;

  RETURN v_sala_id;
END;
$$;

REVOKE INSERT ON public.salas FROM authenticated;
REVOKE INSERT ON public.salas FROM anon;