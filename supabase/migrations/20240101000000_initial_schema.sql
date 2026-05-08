-- InView MVP — Initial Schema
-- Run this in your Supabase SQL editor or via `supabase db push`

-- ─── Extensions ───────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Custom types ─────────────────────────────────────────────────────────────

CREATE TYPE agency_plan AS ENUM ('free', 'pro', 'enterprise');
CREATE TYPE property_status AS ENUM ('draft', 'published', 'archived');

-- ─── agencies ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS agencies (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  plan       agency_plan NOT NULL DEFAULT 'free',
  owner_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast lookup of an agency by its owner
CREATE INDEX idx_agencies_owner_id ON agencies(owner_id);

-- ─── properties ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS properties (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id  UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 300),
  address    TEXT CHECK (char_length(address) <= 500),
  status     property_status NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_properties_agency_id ON properties(agency_id);

-- ─── rooms ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS rooms (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id   UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  order_index   INTEGER NOT NULL DEFAULT 0,
  panorama_url  TEXT CHECK (panorama_url ~* '^https?://'),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rooms_property_id ON rooms(property_id);
CREATE INDEX idx_rooms_property_order ON rooms(property_id, order_index);

-- ─── hotspots ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS hotspots (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  to_room_id   UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  pitch        NUMERIC(7,4) NOT NULL DEFAULT 0
                 CHECK (pitch BETWEEN -90 AND 90),
  yaw          NUMERIC(7,4) NOT NULL DEFAULT 0
                 CHECK (yaw BETWEEN 0 AND 360),
  label        TEXT CHECK (char_length(label) <= 100),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT hotspot_no_self_loop CHECK (from_room_id <> to_room_id)
);

CREATE INDEX idx_hotspots_from_room_id ON hotspots(from_room_id);

-- ─── tours ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS tours (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id  UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  public_slug  TEXT NOT NULL UNIQUE
                 CHECK (char_length(public_slug) BETWEEN 6 AND 100
                        AND public_slug ~ '^[a-z0-9\-]+$'),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT tours_one_per_property UNIQUE (property_id)
);

CREATE INDEX idx_tours_public_slug ON tours(public_slug);
CREATE INDEX idx_tours_property_id ON tours(property_id);
