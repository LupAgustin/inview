import { createClient } from '@supabase/supabase-js'
import type { Database } from '@inview/shared'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    '[InView] Missing Supabase configuration. Copy .env.example → apps/web/.env and fill in your project URL and anon key.',
  )
}

/**
 * Singleton Supabase client — import this everywhere instead of calling createClient directly.
 * Typed against the Database interface for full type safety on all queries.
 */
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
