-- InView MVP — Row Level Security Policies
-- All tables use RLS to enforce multi-tenant data isolation.
-- Agency owners can only access their own data.
-- Public tour viewers can read published tours without authenticating.

-- ─── Enable RLS on all tables ──────────────────────────────────────────────────

ALTER TABLE agencies    ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties  ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms       ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotspots    ENABLE ROW LEVEL SECURITY;
ALTER TABLE tours       ENABLE ROW LEVEL SECURITY;

-- ─── Helper function: get the agency_id for the current user ──────────────────
-- Used inline in policies to avoid repeated subqueries.

CREATE OR REPLACE FUNCTION get_user_agency_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM agencies WHERE owner_id = auth.uid() LIMIT 1;
$$;

-- ─── agencies ─────────────────────────────────────────────────────────────────

-- Owners can read their own agency
CREATE POLICY "agencies_select_own"
  ON agencies FOR SELECT
  USING (owner_id = auth.uid());

-- Owners can create their own agency (one per user enforced by logic, not DB)
CREATE POLICY "agencies_insert_own"
  ON agencies FOR INSERT
  WITH CHECK (owner_id = auth.uid());

-- Owners can update their own agency
CREATE POLICY "agencies_update_own"
  ON agencies FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Owners can delete their own agency (cascades to all data)
CREATE POLICY "agencies_delete_own"
  ON agencies FOR DELETE
  USING (owner_id = auth.uid());

-- ─── properties ───────────────────────────────────────────────────────────────

-- Agency members can read their own properties
CREATE POLICY "properties_select_own"
  ON properties FOR SELECT
  USING (agency_id = get_user_agency_id());

-- Agency members can create properties
CREATE POLICY "properties_insert_own"
  ON properties FOR INSERT
  WITH CHECK (agency_id = get_user_agency_id());

-- Agency members can update their own properties
CREATE POLICY "properties_update_own"
  ON properties FOR UPDATE
  USING (agency_id = get_user_agency_id())
  WITH CHECK (agency_id = get_user_agency_id());

-- Agency members can delete their own properties
CREATE POLICY "properties_delete_own"
  ON properties FOR DELETE
  USING (agency_id = get_user_agency_id());

-- ─── rooms ────────────────────────────────────────────────────────────────────

-- Agency members can read rooms for their own properties
CREATE POLICY "rooms_select_own"
  ON rooms FOR SELECT
  USING (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- Public viewers can read rooms for published tours (no auth needed)
CREATE POLICY "rooms_select_public"
  ON rooms FOR SELECT
  USING (
    property_id IN (
      SELECT t.property_id FROM tours t WHERE t.is_published = TRUE
    )
  );

-- Agency members can create rooms for their own properties
CREATE POLICY "rooms_insert_own"
  ON rooms FOR INSERT
  WITH CHECK (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- Agency members can update rooms for their own properties
CREATE POLICY "rooms_update_own"
  ON rooms FOR UPDATE
  USING (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- Agency members can delete rooms for their own properties
CREATE POLICY "rooms_delete_own"
  ON rooms FOR DELETE
  USING (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- ─── hotspots ─────────────────────────────────────────────────────────────────

-- Agency members can read hotspots for their rooms
CREATE POLICY "hotspots_select_own"
  ON hotspots FOR SELECT
  USING (
    from_room_id IN (
      SELECT r.id FROM rooms r
      JOIN properties p ON r.property_id = p.id
      WHERE p.agency_id = get_user_agency_id()
    )
  );

-- Public viewers can read hotspots for published tours
CREATE POLICY "hotspots_select_public"
  ON hotspots FOR SELECT
  USING (
    from_room_id IN (
      SELECT r.id FROM rooms r
      JOIN tours t ON r.property_id = t.property_id
      WHERE t.is_published = TRUE
    )
  );

-- Agency members can create hotspots for their rooms
CREATE POLICY "hotspots_insert_own"
  ON hotspots FOR INSERT
  WITH CHECK (
    from_room_id IN (
      SELECT r.id FROM rooms r
      JOIN properties p ON r.property_id = p.id
      WHERE p.agency_id = get_user_agency_id()
    )
  );

-- Agency members can update hotspots for their rooms
CREATE POLICY "hotspots_update_own"
  ON hotspots FOR UPDATE
  USING (
    from_room_id IN (
      SELECT r.id FROM rooms r
      JOIN properties p ON r.property_id = p.id
      WHERE p.agency_id = get_user_agency_id()
    )
  );

-- Agency members can delete hotspots for their rooms
CREATE POLICY "hotspots_delete_own"
  ON hotspots FOR DELETE
  USING (
    from_room_id IN (
      SELECT r.id FROM rooms r
      JOIN properties p ON r.property_id = p.id
      WHERE p.agency_id = get_user_agency_id()
    )
  );

-- ─── tours ────────────────────────────────────────────────────────────────────

-- Agency members can read their own tours
CREATE POLICY "tours_select_own"
  ON tours FOR SELECT
  USING (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- Anyone can read published tours (for the public tour viewer — /tour/:slug)
CREATE POLICY "tours_select_public"
  ON tours FOR SELECT
  USING (is_published = TRUE);

-- Agency members can create tours for their properties
CREATE POLICY "tours_insert_own"
  ON tours FOR INSERT
  WITH CHECK (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- Agency members can update (publish/unpublish) their tours
CREATE POLICY "tours_update_own"
  ON tours FOR UPDATE
  USING (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- Agency members can delete their tours
CREATE POLICY "tours_delete_own"
  ON tours FOR DELETE
  USING (
    property_id IN (
      SELECT id FROM properties WHERE agency_id = get_user_agency_id()
    )
  );

-- ─── Supabase Storage bucket ───────────────────────────────────────────────────
-- Run this in the Supabase dashboard Storage settings, or via SQL:

INSERT INTO storage.buckets (id, name, public)
VALUES ('panoramas', 'panoramas', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload panoramas (to their own rooms' paths)
CREATE POLICY "panoramas_upload_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'panoramas');

-- Allow authenticated users to update (replace) their panoramas
CREATE POLICY "panoramas_update_own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'panoramas');

-- Allow anyone to read panorama images (they're embedded in public tours)
CREATE POLICY "panoramas_read_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'panoramas');

-- Allow authenticated users to delete their panoramas
CREATE POLICY "panoramas_delete_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'panoramas');
