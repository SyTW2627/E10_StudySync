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
-- url_guia es una ruta relativa de la ULL (p. ej. /apps/guias/guias/view_guide/44801/);
-- el frontend le antepone el dominio base.
CREATE TABLE IF NOT EXISTS asignaturas (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo     TEXT   NOT NULL,
  nombre     TEXT   NOT NULL,
  url_guia   TEXT,
  grado_id   BIGINT NOT NULL REFERENCES grados(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (codigo, grado_id)
);

-- ── Índices ────────────────────────────────────────────────
-- No hace falta índice por codigo: UNIQUE (codigo, grado_id) ya lo cubre.
CREATE INDEX IF NOT EXISTS asignaturas_grado_id_idx ON asignaturas (grado_id);

-- ── Row Level Security ────────────────────────────────────────────────────────
-- Tablas de catálogo: solo lectura desde el cliente; nadie puede escribir
-- (solo el service role en seed / migraciones).

ALTER TABLE grados      ENABLE ROW LEVEL SECURITY;
ALTER TABLE asignaturas ENABLE ROW LEVEL SECURITY;

-- Los grados deben poder leerse sin sesión: el registro pide elegir grado.
CREATE POLICY "Lectura de grados"
  ON grados FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Lectura de asignaturas para autenticados"
  ON asignaturas FOR SELECT
  TO authenticated
  USING (true);
