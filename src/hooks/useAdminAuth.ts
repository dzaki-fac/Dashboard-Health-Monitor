import { useEffect, useState } from 'react'
import { getSupabase } from '../lib/supabaseClient'

export interface AdminAuthState {
  email: string | null
  loading: boolean
  error: string | null
  available: boolean
}

/**
 * Login penguji memakai Supabase Auth (email + password).
 * Tidak ada service_role key di bundle; otorisasi data lewat RLS.
 */
export function useAdminAuth() {
  const [state, setState] = useState<AdminAuthState>({
    email: null,
    loading: true,
    error: null,
    available: getSupabase() !== null,
  })

  useEffect(() => {
    const sb = getSupabase()
    if (!sb) {
      setState((s) => ({ ...s, loading: false }))
      return
    }
    sb.auth.getSession().then(({ data }) => {
      setState((s) => ({
        ...s,
        email: data.session?.user.email ?? null,
        loading: false,
      }))
    })
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setState((s) => ({ ...s, email: session?.user.email ?? null }))
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string) => {
    const sb = getSupabase()
    if (!sb) {
      setState((s) => ({ ...s, error: 'Supabase belum dikonfigurasi' }))
      return
    }
    setState((s) => ({ ...s, loading: true, error: null }))
    const { error } = await sb.auth.signInWithPassword({ email, password })
    setState((s) => ({
      ...s,
      loading: false,
      error: error ? error.message : null,
    }))
  }

  const signOut = async () => {
    await getSupabase()?.auth.signOut()
    setState((s) => ({ ...s, email: null }))
  }

  return { ...state, signIn, signOut }
}
