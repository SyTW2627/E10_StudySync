-- Migración: participantes y Pomodoro de cada sala

create type rol_sala as enum ('admin', 'miembro');
create type fase_pomodoro as enum ('estudio', 'descanso_corto', 'descanso_largo');

create table participantes(
  sala_id uuid not null references salas(id) on delete cascade,
  perfil_id uuid not null references perfiles(id) on delete cascade,
  rol rol_sala not null default 'miembro',
  joined_at timestamptz not null default now(),
  primary key (sala_id, perfil_id)
);

create index participantes_perfil_idx on participantes (perfil_id);

-- Pomodoro sincronizado: no se guarda el tiempo restante cada segundo, sino
-- cuándo empezó y cuánto llevaba. Cada cliente calcula en local:
--   restante = duración_de_la_fase * 60
--              - segundos_transcurridos
--              - (si en_marcha: ahora - inicio_ts)
-- Todos los valores tienen defecto para que el trigger de alta de sala solo
-- tenga que insertar sala_id.
create table pomodoro (
  sala_id uuid primary key references salas(id) on delete cascade,
  fase fase_pomodoro not null default 'estudio',
  minutos_estudio smallint not null default 25 check (minutos_estudio between 1 and 180),
  minutos_descanso_corto smallint not null default 5 check (minutos_descanso_corto between 1 and 60),
  minutos_descanso_largo smallint not null default 15 check (minutos_descanso_largo between 1 and 120),
  en_marcha boolean not null default false,
  inicio_ts timestamptz,
  segundos_transcurridos int not null default 0 check (segundos_transcurridos >= 0),
  ciclo smallint not null default 0 check (ciclo >= 0),
  updated_at timestamptz not null default now(),
  check (not en_marcha or inicio_ts is not null)
);

alter table participantes enable row level security;
alter table pomodoro enable row level security;