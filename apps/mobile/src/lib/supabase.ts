import 'react-native-url-polyfill/auto'
import { createClient } from '@supabase/supabase-js'
import Constants from 'expo-constants'

const supabaseUrl = Constants.expoConfig?.extra?.supabaseUrl as string | undefined
const supabaseAnonKey = Constants.expoConfig?.extra?.supabaseAnonKey as string | undefined

// Fallback to env vars for Expo Go development
const url = supabaseUrl ?? (process.env.EXPO_PUBLIC_SUPABASE_URL as string)
const key = supabaseAnonKey ?? (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string)

if (!url || !key) {
  throw new Error(
    'Missing Supabase configuration. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.',
  )
}

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false, // Expo doesn't support URL detection
  },
})
