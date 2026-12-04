-- 1. Actualizar trigger de amistades (limpiar notificación al aceptar/rechazar)
CREATE OR REPLACE FUNCTION public.trg_notificar_amistad()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nombre text;
BEGIN
  -- Si se elimina una solicitud pendiente (rechazo), borrar su notificación
  IF TG_OP = 'DELETE' THEN
    IF OLD.estado = 'pendiente' THEN
      DELETE FROM public.notificaciones
      WHERE user_id = OLD.receptor_id
        AND tipo = 'solicitud_amistad'
        AND payload->>'solicitante_id' = OLD.solicitante_id::text;
    END IF;
    RETURN OLD;
  END IF;

  -- Nueva solicitud pendiente (o reactivada desde rechazada)
  IF NEW.estado = 'pendiente' AND (TG_OP = 'INSERT' OR OLD.estado IS DISTINCT FROM 'pendiente') THEN
    SELECT nombre INTO v_nombre
    FROM public.perfiles
    WHERE id = NEW.solicitante_id;

    INSERT INTO public.notificaciones (user_id, tipo, payload)
    VALUES (
      NEW.receptor_id,
      'solicitud_amistad',
      jsonb_build_object(
        'solicitante_id', NEW.solicitante_id,
        'nombre', COALESCE(v_nombre, 'Usuario')
      )
    );
  END IF;

  -- Solicitud aceptada o rechazada por UPDATE -> borrar la notificación pendiente
  IF TG_OP = 'UPDATE' AND OLD.estado = 'pendiente' AND NEW.estado IN ('aceptada', 'rechazada') THEN
    DELETE FROM public.notificaciones
    WHERE user_id = NEW.receptor_id
      AND tipo = 'solicitud_amistad'
      AND payload->>'solicitante_id' = NEW.solicitante_id::text;

    -- Si se aceptó, avisar al solicitante original
    IF NEW.estado = 'aceptada' THEN
      SELECT nombre INTO v_nombre
      FROM public.perfiles
      WHERE id = NEW.receptor_id;

      INSERT INTO public.notificaciones (user_id, tipo, payload)
      VALUES (
        NEW.solicitante_id,
        'amistad_aceptada',
        jsonb_build_object(
          'amigo_id', NEW.receptor_id,
          'nombre', COALESCE(v_nombre, 'Usuario')
        )
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_amistad_notificar ON public.amistades;
CREATE TRIGGER on_amistad_notificar
AFTER INSERT OR UPDATE OF estado OR DELETE ON public.amistades
FOR EACH ROW
EXECUTE FUNCTION public.trg_notificar_amistad();

-- 2. Actualizar trigger de amigo estudiando (omitir si el amigo ya está en esa sala)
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
          'nombre_sala', COALESCE(v_nombre_sala, 'una sala')
        )
      );
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;