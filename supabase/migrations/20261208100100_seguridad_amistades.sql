-- Migración: amistades
--
-- 20261203112248 dio INSERT y UPDATE sobre todas las columnas de amistades y añadió una política
-- de UPDATE que solo exigía ser una de las dos personas. Como las políticas permisivas se suman,
-- quien enviaba la solicitud podía:
--  * marcarla él mismo como 'aceptada' (amistad sin consentimiento), y con ello recibir las
--    notificaciones «amigo estudiando» de la otra persona;
--  * cambiar solicitante_id / receptor_id para apuntar a cualquier otro usuario.
--
-- Ahora solo se puede tocar la columna estado, y solo quien recibe una solicitud pendiente puede
-- aceptarla o rechazarla. Para volver a pedir amistad tras un rechazo se borra la fila y se crea
-- otra (las políticas de alta y baja ya lo permiten).

-- Permisos por columna (revocar el permiso de tabla también quita los de columna)
revoke insert, update on public.amistades from authenticated;
grant insert (solicitante_id, receptor_id, estado) on public.amistades to authenticated;
grant update (estado) on public.amistades to authenticated;

-- Fuera la política demasiado amplia y la antigua de respuesta, que se rehace más estricta
drop policy if exists "Participantes actualizan sus solicitudes" on public.amistades;
drop policy if exists "amistades_respuesta" on public.amistades;

create policy "amistades_respuesta" on public.amistades
  for update to authenticated
  using (
    receptor_id = (select auth.uid())
    and estado = 'pendiente'
  )
  with check (
    receptor_id = (select auth.uid())
    and estado in ('aceptada', 'rechazada')
  );

-- La solicitud nueva siempre nace pendiente y nunca hacia uno mismo
drop policy if exists "Usuarios envian solicitudes como solicitante" on public.amistades;
drop policy if exists "amistades_solicitud" on public.amistades;

create policy "amistades_solicitud" on public.amistades
  for insert to authenticated
  with check (
    solicitante_id = (select auth.uid())
    and solicitante_id <> receptor_id
    and estado = 'pendiente'
  );
