-- Migration: academico
-- Crea las tablas de grados y asignaturas de la ULL
-- Los datos se cargan en supabase/seed.sql
 
-- Tabla de grados 
CREATE TABLE IF NOT EXISTS grados (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre     TEXT   NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
-- Tabla de asignaturas
CREATE TABLE IF NOT EXISTS asignaturas (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo     TEXT   NOT NULL,
  nombre     TEXT   NOT NULL,
  url_guia   TEXT,
  grado_id   BIGINT NOT NULL REFERENCES grados(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (codigo, grado_id)
);
 
-- Índices
CREATE INDEX IF NOT EXISTS asignaturas_grado_id_idx ON asignaturas (grado_id);
CREATE INDEX IF NOT EXISTS asignaturas_codigo_idx    ON asignaturas (codigo);
 
-- Row Level Security
-- Tablas de catálogo: cualquier usuario autenticado puede leer; nadie puede
-- escribir desde el cliente
 
ALTER TABLE grados      ENABLE ROW LEVEL SECURITY;
ALTER TABLE asignaturas ENABLE ROW LEVEL SECURITY;
 
CREATE POLICY "Lectura pública de grados"
  ON grados FOR SELECT
  TO authenticated
  USING (true);
 
CREATE POLICY "Lectura pública de asignaturas"
  ON asignaturas FOR SELECT
  TO authenticated
  USING (true);



























Academico migration · SQL
-- Migration: academico
-- Crea las tablas de grados y asignaturas de la ULL.
-- Los datos se cargan en supabase/seed.sql (ver SCRUM-11).
 
-- ── Tabla de grados ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS grados (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre     TEXT   NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
-- ── Tabla de asignaturas ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS asignaturas (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo     TEXT   NOT NULL,
  nombre     TEXT   NOT NULL,
  url_guia   TEXT,
  grado_id   BIGINT NOT NULL REFERENCES grados(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (codigo, grado_id)
);
 
-- ── Índices ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS asignaturas_grado_id_idx ON asignaturas (grado_id);
CREATE INDEX IF NOT EXISTS asignaturas_codigo_idx    ON asignaturas (codigo);
 
-- ── Row Level Security ────────────────────────────────────────────────────────
-- Tablas de catálogo: cualquier usuario autenticado puede leer; nadie puede
-- escribir desde el cliente (solo el service role en seed / migraciones).
 
ALTER TABLE grados      ENABLE ROW LEVEL SECURITY;
ALTER TABLE asignaturas ENABLE ROW LEVEL SECURITY;
 
CREATE POLICY "Lectura pública de grados"
  ON grados FOR SELECT
  TO authenticated
  USING (true);
 
CREATE POLICY "Lectura pública de asignaturas"
  ON asignaturas FOR SELECT
  TO authenticated
  USING (true);
 
Claude terminó la respuesta


