import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** apakah modul berjalan dengan Supabase (env terisi) */
export const hasSupabase = Boolean(url && anonKey)

let client: SupabaseClient | null = null

/** client dibuat lazily agar bundle dashboard tidak pernah memuatnya */
export function getSupabase(): SupabaseClient | null {
  if (!hasSupabase) return null
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  }
  return client
}

/** nama tabel */
export const TABLE_SESSIONS = 'testing_sessions'
