import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** apakah modul berjalan dengan Supabase (env terisi) */
export const hasSupabase = Boolean(url && anonKey)

let client: SupabaseClient | null = null
let anonClient: SupabaseClient | null = null

/**
 * Client untuk halaman penguji (login + baca/ubah/hapus sesi).
 *
 * `persistSession: true` supaya sesi login bertahan. Konsekuensinya client ini
 * bisa mengirim request sebagai role `authenticated`.
 */
export function getSupabase(): SupabaseClient | null {
  if (!hasSupabase) return null
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  }
  return client
}

/**
 * Client khusus INSERT responden pada `/testing.html`.
 *
 * PENTING: storage key sengaja berbeda dan `persistSession: false`. Kalau
 * responden memakai client yang sama dengan penguji, halaman testing di browser
 * yang pernah login admin akan mengirim insert sebagai role `authenticated`,
 * padahal role itu tidak diberi GRANT/policy INSERT. Akibatnya penyimpanan
 * gagal hanya di browser penguji (gejala: "kadang masuk, kadang tidak").
 * Client ini selalu `anon`.
 */
export function getSupabaseAnon(): SupabaseClient | null {
  if (!hasSupabase) return null
  if (!anonClient) {
    anonClient = createClient(url!, anonKey!, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        storageKey: 'jabar.testing.public',
      },
    })
  }
  return anonClient
}

/** nama tabel */
export const TABLE_SESSIONS = 'testing_sessions'
