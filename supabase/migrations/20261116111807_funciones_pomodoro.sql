ALTER TABLE public.pomodoro ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lectura publica pomodoro" ON public.pomodoro
    FOR SELECT TO authenticated
    USING (true);

REVOKE INSERT, UPDATE, DELETE ON public.pomodoro FROM authenticated;

-- INICIAR POMODORO
CREATE OR REPLACE FUNCTION public.iniciar_pomodoro(p_sala_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_es_admin boolean;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION 'Sin sesión' USING ERRCODE = 'SL000'; END IF;

    SELECT EXISTS (SELECT 1 FROM public.salas WHERE id = p_sala_id AND creator_id = v_user_id) INTO v_es_admin;
    IF NOT v_es_admin THEN RAISE EXCEPTION 'Solo el creador puede controlar el Pomodoro' USING ERRCODE = 'SL007'; END IF;

    UPDATE public.pomodoro
    SET en_marcha = true,
        inicio_ts = now(),
        updated_at = now()
    WHERE sala_id = p_sala_id AND en_marcha = false;
END;
$$;

CREATE OR REPLACE FUNCTION public.pausar_pomodoro(p_sala_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_es_admin boolean;
    v_inicio_ts timestamptz;
    v_segundos_extra int;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION 'Sin sesión' USING ERRCODE = 'SL000'; END IF;

    SELECT EXISTS (SELECT 1 FROM public.salas WHERE id = p_sala_id AND creator_id = v_user_id) INTO v_es_admin;
    IF NOT v_es_admin THEN RAISE EXCEPTION 'Solo el creador puede controlar el Pomodoro' USING ERRCODE = 'SL007'; END IF;

    SELECT inicio_ts INTO v_inicio_ts FROM public.pomodoro WHERE sala_id = p_sala_id AND en_marcha = true;
    
    IF v_inicio_ts IS NOT NULL THEN
        v_segundos_extra := EXTRACT(EPOCH FROM (now() - v_inicio_ts))::int;

        UPDATE public.pomodoro
        SET en_marcha = false,
            segundos_transcurridos = segundos_transcurridos + v_segundos_extra,
            inicio_ts = null,
            updated_at = now()
        WHERE sala_id = p_sala_id;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.saltar_fase_pomodoro(p_sala_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_es_admin boolean;
    v_fase text;
    v_ciclo smallint;
    v_nueva_fase text;
BEGIN
    IF v_user_id IS NULL THEN RAISE EXCEPTION 'Sin sesión' USING ERRCODE = 'SL000'; END IF;

    SELECT EXISTS (SELECT 1 FROM public.salas WHERE id = p_sala_id AND creator_id = v_user_id) INTO v_es_admin;
    IF NOT v_es_admin THEN RAISE EXCEPTION 'Solo el creador puede controlar el Pomodoro' USING ERRCODE = 'SL007'; END IF;

    SELECT fase::text, ciclo INTO v_fase, v_ciclo FROM public.pomodoro WHERE sala_id = p_sala_id;

    IF v_fase = 'estudio' THEN
        IF (v_ciclo + 1) % 4 = 0 THEN
            v_nueva_fase := 'descanso_largo';
        ELSE
            v_nueva_fase := 'descanso_corto';
        END IF;
    ELSE
        v_nueva_fase := 'estudio';
        v_ciclo := v_ciclo + 1;
    END IF;

    UPDATE public.pomodoro
    SET fase = v_nueva_fase::public.fase_pomodoro,
        ciclo = v_ciclo,
        en_marcha = false,
        inicio_ts = null,
        segundos_transcurridos = 0,
        updated_at = now()
    WHERE sala_id = p_sala_id;
END;
$$;