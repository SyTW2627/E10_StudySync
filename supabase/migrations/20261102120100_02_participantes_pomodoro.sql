create type rol_sala as enum ('admin', 'miembro');
create type fase_pomodoro as enum ('estudio', 'descanso_corto', 'descanso_largo');

create table participantes(
  sala_id uuid not null references salas(id) on delete cascade,
  perfil_id uuid not null references perfiles(id) on delete cascade,
  rol rol_sala not null default 'miembro',
  joined_at timestamptz not null default now(),
  primary key (sala_id, perfil_id)
);

create table pomodoro (
  sala_id uuid primary key references salas(id) on delete cascade,
  fase fase_pomodoro not null default 'estudio',
  minutos_restantes smallint not null check (minutos_restantes >= 0),
  updated_at timestamptz not null default now()
);

alter table participantes enable row level security;
alter table pomodoro enable row level security;