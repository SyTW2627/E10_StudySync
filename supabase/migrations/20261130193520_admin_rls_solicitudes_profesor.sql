-- Permite a los admins aprobar/rechazar solicitudes
CREATE POLICY "admins pueden actualizar solicitudes_profesor"
ON solicitudes_profesor
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM perfiles
    WHERE id = auth.uid() AND rol = 'admin'
  )
);

-- Permite a los admins cambiar el rol de perfiles al aprobar
CREATE POLICY "admins pueden actualizar rol en perfiles"
ON perfiles
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM perfiles p
    WHERE p.id = auth.uid() AND p.rol = 'admin'
  )
);