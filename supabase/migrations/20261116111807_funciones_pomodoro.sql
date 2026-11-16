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

    -- Leer la hora exacta en la que se le dio al 'Play'
    SELECT inicio_ts INTO v_inicio_ts FROM public.pomodoro WHERE sala_id = p_sala_id AND en_marcha = true;
    
    IF v_inicio_ts IS NOT NULL THEN
        -- Calcular cuántos segundos han pasado reales desde el Play
        v_segundos_extra := EXTRACT(EPOCH FROM (now() - v_inicio_ts))::int;

        -- Pausar y sumar los segundos a la 'mochila'
        UPDATE public.pomodoro
        SET en_marcha = false,
            segundos_transcurridos = segundos_transcurridos + v_segundos_extra,
            inicio_ts = null,
            updated_at = now()
        WHERE sala_id = p_sala_id;
    END IF;
END;
$$;