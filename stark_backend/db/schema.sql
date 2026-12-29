-- Marvel Vault PostgreSQL / Supabase Schema
-- Run this once in Supabase SQL Editor (or: psql $DATABASE_URL -f db/schema.sql)

CREATE TABLE IF NOT EXISTS phases (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  saga TEXT NOT NULL,
  years TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  accent TEXT NOT NULL,
  gradient TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS movies (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  year INTEGER NOT NULL,
  release_date DATE NOT NULL,
  phase_id TEXT NOT NULL REFERENCES phases(id) ON DELETE RESTRICT,
  director TEXT NOT NULL,
  heroes TEXT[] NOT NULL DEFAULT '{}',
  cast_members TEXT[] NOT NULL DEFAULT '{}',
  synopsis TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Released',
  poster_url TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_movies_phase_id ON movies(phase_id);
CREATE INDEX IF NOT EXISTS idx_movies_release_date ON movies(release_date);

-- Server-side OMDb poster cache (fetches each movie once, cached forever)
CREATE TABLE IF NOT EXISTS poster_cache (
  movie_id TEXT PRIMARY KEY REFERENCES movies(id) ON DELETE CASCADE,
  poster_url TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'omdb',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
