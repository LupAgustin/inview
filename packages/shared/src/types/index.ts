import type { Database } from './database'

// ─── Row types (from Supabase) ────────────────────────────────────────────────

export type Agency = Database['public']['Tables']['agencies']['Row']
export type Property = Database['public']['Tables']['properties']['Row']
export type Room = Database['public']['Tables']['rooms']['Row']
export type Hotspot = Database['public']['Tables']['hotspots']['Row']
export type Tour = Database['public']['Tables']['tours']['Row']

// ─── Insert types ─────────────────────────────────────────────────────────────

export type AgencyInsert = Database['public']['Tables']['agencies']['Insert']
export type PropertyInsert = Database['public']['Tables']['properties']['Insert']
export type RoomInsert = Database['public']['Tables']['rooms']['Insert']
export type HotspotInsert = Database['public']['Tables']['hotspots']['Insert']
export type TourInsert = Database['public']['Tables']['tours']['Insert']

// ─── Update types ─────────────────────────────────────────────────────────────

export type PropertyUpdate = Database['public']['Tables']['properties']['Update']
export type RoomUpdate = Database['public']['Tables']['rooms']['Update']
export type HotspotUpdate = Database['public']['Tables']['hotspots']['Update']

// ─── Composite types for the tour viewer ─────────────────────────────────────

export interface RoomWithHotspots extends Room {
  hotspots: Hotspot[]
}

export interface PropertyWithRooms extends Property {
  rooms: RoomWithHotspots[]
}

export interface TourWithProperty extends Tour {
  property: PropertyWithRooms
}

// ─── Enums ────────────────────────────────────────────────────────────────────

export type PropertyStatus = Property['status']
export type AgencyPlan = Agency['plan']

// ─── Panorama helpers ─────────────────────────────────────────────────────────

/** Hotspot placement position: pitch ∈ [-90, 90], yaw ∈ [0, 360) */
export interface HotspotPosition {
  pitch: number
  yaw: number
}

export type { Database }
