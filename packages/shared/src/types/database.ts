export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      agencies: {
        Row: {
          id: string
          name: string
          plan: 'free' | 'pro' | 'enterprise'
          owner_id: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          plan?: 'free' | 'pro' | 'enterprise'
          owner_id: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          plan?: 'free' | 'pro' | 'enterprise'
          owner_id?: string
          created_at?: string
        }
      }
      properties: {
        Row: {
          id: string
          agency_id: string
          name: string
          address: string | null
          status: 'draft' | 'published' | 'archived'
          created_at: string
        }
        Insert: {
          id?: string
          agency_id: string
          name: string
          address?: string | null
          status?: 'draft' | 'published' | 'archived'
          created_at?: string
        }
        Update: {
          id?: string
          agency_id?: string
          name?: string
          address?: string | null
          status?: 'draft' | 'published' | 'archived'
          created_at?: string
        }
      }
      rooms: {
        Row: {
          id: string
          property_id: string
          name: string
          order_index: number
          panorama_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          property_id: string
          name: string
          order_index?: number
          panorama_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          property_id?: string
          name?: string
          order_index?: number
          panorama_url?: string | null
          created_at?: string
        }
      }
      hotspots: {
        Row: {
          id: string
          from_room_id: string
          to_room_id: string
          pitch: number
          yaw: number
          label: string | null
          created_at: string
        }
        Insert: {
          id?: string
          from_room_id: string
          to_room_id: string
          pitch?: number
          yaw?: number
          label?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          from_room_id?: string
          to_room_id?: string
          pitch?: number
          yaw?: number
          label?: string | null
          created_at?: string
        }
      }
      tours: {
        Row: {
          id: string
          property_id: string
          public_slug: string
          is_published: boolean
          created_at: string
        }
        Insert: {
          id?: string
          property_id: string
          public_slug: string
          is_published?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          property_id?: string
          public_slug?: string
          is_published?: boolean
          created_at?: string
        }
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: {
      property_status: 'draft' | 'published' | 'archived'
      agency_plan: 'free' | 'pro' | 'enterprise'
    }
  }
}
