-- Migración: mensajes, pizarras y ficheros de las salas

create table mensajes (
  id uuid primary key default gen_random_uuid(),
  sala_id uuid not null references salas(id) on delete cascade,
  autor_id uuid not null references perfiles(id) on delete cascade,
  contenido text not null check (length(trim(contenido)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index mensajes_sala_fecha_idx on mensajes (sala_id, created_at desc);

-- Una pizarra por sala
create table pizarras (
  id uuid primary key default gen_random_uuid(),
  sala_id uuid not null unique references salas(id) on delete cascade,
  estado_dibujo jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table ficheros (
  id uuid primary key default gen_random_uuid(),
  sala_id uuid not null references salas(id) on delete cascade,
  subido_por uuid not null references perfiles(id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now()
);

create index ficheros_sala_idx on ficheros (sala_id);

alter table mensajes enable row level security;
alter table pizarras enable row level security;
alter table ficheros enable row level security;