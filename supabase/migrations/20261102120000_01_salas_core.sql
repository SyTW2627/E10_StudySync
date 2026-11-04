create type tipo_sala as enum ('publica', 'privada');
create type modo_estudio as enum ('comun', 'individual');

create table salas (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references perfiles(id) on delete restrict,
  asignatura_id int not null references asignatura(id) on delete restrict,
  nombre text not null,
  tipo tipo_sala not null default 'publica',
  password_hash text,
  limite_usuarios smallint not null check (limite_usuarios between 2 and 50),
  estado modo_estudio not null default 'individual',
  created_at timestamptz not null default now()
);

create table favoritos_salas (
  perfil_id uuid not null references perfiles(id) on delete cascade,
  sala_id uuid not null references salas(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (perfil_id, sala_id)
);

alter table salas enable row level security;
alter table favoritos_salas enable row level security;