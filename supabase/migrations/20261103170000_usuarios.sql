-- Migración: usuarios (SCRUM-8)
-- Requiere las tablas grados y asignaturas (migración académica, SCRUM-11),
-- por eso su timestamp es posterior a 20261103155758_academico.sql.
-- Las políticas RLS van en la última migración (SCRUM-9); aquí solo se activa RLS.

-- ---------------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------------
create type public.rol_usuario as enum ('alumno', 'profesor', 'admin');
create type public.estado_solicitud as enum ('pendiente', 'aprobada', 'rechazada');
create type public.estado_amistad as enum ('pendiente', 'aceptada', 'rechazada');

-- ---------------------------------------------------------------------------
-- Perfiles: cuelgan de auth.users (el correo vive allí, no se repite aquí)
-- ---------------------------------------------------------------------------
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (length(trim(nombre)) > 0),
  avatar_url text,
  rol public.rol_usuario not null default 'alumno',
  grado_id bigint references public.grados (id) on delete set null,
  curso smallint check (curso between 1 and 6),
  profesor_verificado boolean not null default false,
  minutos_totales int not null default 0 check (minutos_totales >= 0),
  puntos_experiencia int not null default 0 check (puntos_experiencia >= 0),
  musica_url text,
  created_at timestamptz not null default now()
);

create index perfiles_grado_idx on public.perfiles (grado_id);

-- ---------------------------------------------------------------------------
-- Solicitudes para ser profesor (las revisa un administrador)
-- ---------------------------------------------------------------------------
create table public.solicitudes_profesor (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.perfiles (id) on delete cascade,
  estado public.estado_solicitud not null default 'pendiente',
  revisado_por uuid references public.perfiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index solicitudes_profesor_user_idx on public.solicitudes_profesor (user_id);

-- Un usuario solo puede tener una solicitud pendiente a la vez
create unique index solicitudes_profesor_pendiente_unica
  on public.solicitudes_profesor (user_id)
  where estado = 'pendiente';

-- ---------------------------------------------------------------------------
-- Logros: catálogo y logros conseguidos por cada usuario
-- ---------------------------------------------------------------------------
create table public.logros (
  id int generated always as identity primary key,
  codigo text not null unique,
  nombre text not null,
  descripcion text not null,
  icono text,
  horas_requeridas int not null check (horas_requeridas >= 0)
);

create table public.usuario_logros (
  user_id uuid not null references public.perfiles (id) on delete cascade,
  logro_id int not null references public.logros (id) on delete cascade,
  obtenido_en timestamptz not null default now(),
  primary key (user_id, logro_id)
);

-- ---------------------------------------------------------------------------
-- Amistades
-- ---------------------------------------------------------------------------
create table public.amistades (
  id uuid primary key default gen_random_uuid(),
  solicitante_id uuid not null references public.perfiles (id) on delete cascade,
  receptor_id uuid not null references public.perfiles (id) on delete cascade,
  estado public.estado_amistad not null default 'pendiente',
  created_at timestamptz not null default now(),
  check (solicitante_id <> receptor_id)
);

-- Impide repetir la pareja de amistad
create unique index amistades_pareja_unica
  on public.amistades (least(solicitante_id, receptor_id), greatest(solicitante_id, receptor_id));

create index amistades_receptor_idx on public.amistades (receptor_id);

-- ---------------------------------------------------------------------------
-- Notificaciones (las crean triggers; el usuario las lee)
-- ---------------------------------------------------------------------------
create table public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.perfiles (id) on delete cascade,
  tipo text not null,
  payload jsonb not null default '{}'::jsonb,
  leida boolean not null default false,
  created_at timestamptz not null default now()
);

create index notificaciones_user_idx on public.notificaciones (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Favoritos de asignaturas
-- ---------------------------------------------------------------------------
create table public.favoritos_asignaturas (
  user_id uuid not null references public.perfiles (id) on delete cascade,
  asignatura_id bigint not null references public.asignaturas (id) on delete cascade,
  primary key (user_id, asignatura_id)
);

-- ---------------------------------------------------------------------------
-- Seguridad: RLS activado desde el principio.
-- Sin políticas nadie puede leer ni escribir desde el cliente (lo esperado
-- hasta que llegue la migración de RLS).
-- ---------------------------------------------------------------------------
alter table public.perfiles enable row level security;
alter table public.solicitudes_profesor enable row level security;
alter table public.logros enable row level security;
alter table public.usuario_logros enable row level security;
alter table public.amistades enable row level security;
alter table public.notificaciones enable row level security;
alter table public.favoritos_asignaturas enable row level security;