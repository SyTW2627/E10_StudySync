-- Permite leer codigo_acceso de las salas (necesario para mostrarlo al admin)
GRANT SELECT (codigo_acceso) ON public.salas TO authenticated;