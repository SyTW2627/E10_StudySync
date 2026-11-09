INSERT INTO public.logros (codigo, nombre, descripcion, icono, horas_requeridas)
VALUES 
  ('primera_sesion', 'Primera sesión', 'Completa tu primera sesión de estudio', 'zap', 0),
  ('madrugador', 'Madrugador', 'Empieza una sesión antes de las 8:00', 'sunrise', 0),
  ('racha_5', 'Racha de 5 días', 'Estudia cinco días seguidos', 'flame', 0),
  ('maratonista', 'Maratonista', 'Estudia 10 horas en total', 'trophy', 10),
  ('anfitrion', 'Anfitrión', 'Crea 5 salas de estudio', 'crown', 0),
  ('centenario', 'Centenario', 'Alcanza 100 horas de estudio', 'clock', 100)
ON CONFLICT (codigo) DO UPDATE 
SET 
  nombre = EXCLUDED.nombre,
  descripcion = EXCLUDED.descripcion,
  icono = EXCLUDED.icono,
  horas_requeridas = EXCLUDED.horas_requeridas;