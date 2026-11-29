import { useState } from 'react'
import { Lock, LogIn, ShieldAlert } from 'lucide-react'

/** Form login penguji (Supabase Auth email + password). */
export function AdminLogin({
  signIn,
  loading,
  error,
  available,
}: {
  signIn: (email: string, password: string) => Promise<void>
  loading: boolean
  error: string | null
  available: boolean
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  return (
    <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-white">
          <Lock className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Masuk sebagai penguji</h2>
          <p className="text-[11px] text-slate-500">
            Halaman ini hanya untuk penguji terdaftar.
          </p>
        </div>
      </div>

      {!available && (
        <p className="mt-3 flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Supabase belum dikonfigurasi. Isi <code>VITE_SUPABASE_URL</code> dan{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> di <code>.env.local</code>, lalu jalankan
            ulang dev server.
          </span>
        </p>
      )}

      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          void signIn(email, password)
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-brand-500"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-brand-500"
          />
        </label>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:bg-slate-200 disabled:text-slate-500"
        >
          <LogIn className="h-4 w-4" /> {loading ? 'Memeriksa…' : 'Masuk'}
        </button>
      </form>
    </div>
  )
}
