-- Migración: sesiones de estudio (historial de horas)

create table sesiones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references perfiles(id) on delete cascade,
  -- si se borra la sala, la sesión se conserva para el historial
  sala_id uuid references salas(id) on delete set null,
  entrada timestamptz not null default now(),
  salida timestamptz,
  minutos int check (minutos >= 0),
  last_heartbeat timestamptz,
  check (salida is null or salida >= entrada)
);

create index sesiones_user_entrada_idx on sesiones (user_id, entrada desc);
-- Sesiones abiertas (para cerrar las colgadas con pg_cron)
create index sesiones_abiertas_idx on sesiones (last_heartbeat) where salida is null;

alter table sesiones enable row level security;