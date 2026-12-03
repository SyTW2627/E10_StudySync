-- 1. Al entrar a una sala: marcar activa = true y solo aplicar cooldown sobre avisos activos
CREATE OR REPLACE FUNCTION public.trg_notificar_amigo_estudiando()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row jsonb := to_jsonb(NEW);
  v_user_id uuid;
  v_sala_id uuid;
  v_nombre_usuario text;
  v_nombre_sala text;
  v_amigo_id uuid;
BEGIN
  v_user_id := COALESCE(
    NULLIF(v_row->>'usuario_id', '')::uuid,
    NULLIF(v_row->>'perfil_id', '')::uuid,
    NULLIF(v_row->>'user_id', '')::uuid
  );
  v_sala_id := NULLIF(v_row->>'sala_id', '')::uuid;

  IF v_user_id IS NULL OR v_sala_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT nombre INTO v_nombre_usuario
  FROM public.perfiles
  WHERE id = v_user_id;

  SELECT nombre INTO v_nombre_sala
  FROM public.salas
  WHERE id = v_sala_id;

  FOR v_amigo_id IN
    SELECT CASE
      WHEN solicitante_id = v_user_id THEN receptor_id
      ELSE solicitante_id
    END
    FROM public.amistades
    WHERE estado = 'aceptada'
      AND (solicitante_id = v_user_id OR receptor_id = v_user_id)
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM public.participantes p
      WHERE p.sala_id = v_sala_id
        AND COALESCE(
          NULLIF(to_jsonb(p)->>'usuario_id', '')::uuid,
          NULLIF(to_jsonb(p)->>'perfil_id', '')::uuid,
          NULLIF(to_jsonb(p)->>'user_id', '')::uuid
        ) = v_amigo_id
        AND (to_jsonb(p)->>'salida_en') IS NULL
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.notificaciones n
      WHERE n.user_id = v_amigo_id
        AND n.tipo = 'amigo_estudiando'
        AND n.payload->>'amigo_id' = v_user_id::text
        AND n.payload->>'sala_id' = v_sala_id::text
        AND COALESCE((n.payload->>'activa')::boolean, true) = true
        AND n.created_at > now() - interval '30 minutes'
    ) THEN
      INSERT INTO public.notificaciones (user_id, tipo, payload)
      VALUES (
        v_amigo_id,
        'amigo_estudiando',
        jsonb_build_object(
          'amigo_id', v_user_id,
          'nombre', COALESCE(v_nombre_usuario, 'Un amigo'),
          'sala_id', v_sala_id,
          'nombre_sala', COALESCE(v_nombre_sala, 'una sala'),
          'activa', true
        )
      );
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

-- 2. Al salir de la sala (DELETE en participantes o UPDATE de salida_en): desactivar botón Unirme
CREATE OR REPLACE FUNCTION public.trg_desactivar_notif_amigo_estudiando()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_row jsonb := to_jsonb(OLD);
  v_new_row jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(NEW) ELSE '{}'::jsonb END;
  v_user_id uuid;
  v_sala_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Solo actuar cuando pasa de activo (salida_en IS NULL) a salido (salida_en IS NOT NULL)
    IF (v_old_row->>'salida_en') IS NOT NULL OR (v_new_row->>'salida_en') IS NULL THEN
      RETURN NEW;
    END IF;
  END IF;

  v_user_id := COALESCE(
    NULLIF(v_old_row->>'usuario_id', '')::uuid,
    NULLIF(v_old_row->>'perfil_id', '')::uuid,
    NULLIF(v_old_row->>'user_id', '')::uuid
  );
  v_sala_id := NULLIF(v_old_row->>'sala_id', '')::uuid;

  IF v_user_id IS NOT NULL AND v_sala_id IS NOT NULL THEN
    UPDATE public.notificaciones
    SET payload = payload || '{"activa": false}'::jsonb
    WHERE tipo = 'amigo_estudiando'
      AND payload->>'amigo_id' = v_user_id::text
      AND payload->>'sala_id' = v_sala_id::text
      AND COALESCE((payload->>'activa')::boolean, true) = true;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_participante_salir_desactivar_notif ON public.participantes;
CREATE TRIGGER on_participante_salir_desactivar_notif
AFTER UPDATE OR DELETE ON public.participantes
FOR EACH ROW
EXECUTE FUNCTION public.trg_desactivar_notif_amigo_estudiando();