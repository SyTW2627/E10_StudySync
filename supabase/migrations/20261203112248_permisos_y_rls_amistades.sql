-- Conceder permisos CRUD sobre public.amistades a usuarios autenticados
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.amistades TO authenticated;

-- Asegurar RLS activo
ALTER TABLE public.amistades ENABLE ROW LEVEL SECURITY;

-- Limpiar políticas previas con estos nombres si existieran
DROP POLICY IF EXISTS "Usuarios ven sus propias amistades" ON public.amistades;
DROP POLICY IF EXISTS "Usuarios envian solicitudes como solicitante" ON public.amistades;
DROP POLICY IF EXISTS "Participantes actualizan sus solicitudes" ON public.amistades;
DROP POLICY IF EXISTS "Participantes eliminan sus solicitudes" ON public.amistades;

-- 1. Lectura: solo relaciones donde participa el usuario
CREATE POLICY "Usuarios ven sus propias amistades"
ON public.amistades FOR SELECT
TO authenticated
USING (auth.uid() = solicitante_id OR auth.uid() = receptor_id);

-- 2. Inserción: solo como solicitante, hacia otro usuario y en estado pendiente
CREATE POLICY "Usuarios envian solicitudes como solicitante"
ON public.amistades FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = solicitante_id
  AND solicitante_id <> receptor_id
  AND estado = 'pendiente'
);

-- 3. Actualización: aceptar solicitud o reactivar una rechazada entre ambos
CREATE POLICY "Participantes actualizan sus solicitudes"
ON public.amistades FOR UPDATE
TO authenticated
USING (auth.uid() = solicitante_id OR auth.uid() = receptor_id)
WITH CHECK (auth.uid() = solicitante_id OR auth.uid() = receptor_id);

-- 4. Borrado: rechazar solicitud o eliminar amistad
CREATE POLICY "Participantes eliminan sus solicitudes"
ON public.amistades FOR DELETE
TO authenticated
USING (auth.uid() = solicitante_id OR auth.uid() = receptor_id);