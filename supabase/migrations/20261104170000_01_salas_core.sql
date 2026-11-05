-- Migración: salas (núcleo) y favoritos de salas
-- Requiere perfiles (migración de usuarios) y asignaturas (migración académica).

create type tipo_sala as enum ('publica', 'privada');
create type modo_estudio as enum ('comun', 'individual');

create table salas (
  id uuid primary key default gen_random_uuid(),
  -- si se borra el usuario, se borran sus salas
  creator_id uuid not null references perfiles(id) on delete cascade,
  asignatura_id bigint not null references asignaturas(id) on delete restrict,
  nombre text not null check (length(trim(nombre)) > 0),
  descripcion text,
  tipo tipo_sala not null default 'publica',
  password_hash text,
  limite_usuarios smallint not null check (limite_usuarios between 2 and 50),
  estado modo_estudio not null default 'individual',
  verificada boolean not null default false,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  -- una sala privada necesita contraseña
  check (tipo = 'publica' or password_hash is not null)
);

create index salas_creator_idx on salas (creator_id);
create index salas_asignatura_activa_idx on salas (asignatura_id, activa);

create table favoritos_salas (
  perfil_id uuid not null references perfiles(id) on delete cascade,
  sala_id uuid not null references salas(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (perfil_id, sala_id)
);

alter table salas enable row level security;
alter table favoritos_salas enable row level security;