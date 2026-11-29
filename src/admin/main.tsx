import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { useAdminAuth } from '../hooks/useAdminAuth'
import { AdminPage } from '../pages/AdminPage'
import { TestingHeader } from '../components/testing/TestingHeader'
import { AdminLogin } from '../components/testing/AdminLogin'

/**
 * Entry panel penguji (`/admin.html`).
 *
 * Dua mode:
 * - **Supabase terkonfigurasi**: wajib login; hanya email di `testing_admins`
 *   yang bisa membaca data (RLS menegakkan, bukan komponen ini).
 * - **Mode lokal** (env kosong): langsung menampilkan sesi yang tersimpan di
 *   browser penguji + ekspor CSV. Tetap berguna saat pengujian dilakukan
 *   offline; kecualikan/hapus dinonaktifkan karena tidak ada server.
 */
function AdminApp() {
  const auth = useAdminAuth()

  return (
    <div className="min-h-screen">
      <TestingHeader
        note={
          auth.available
            ? 'Admin · Hasil Pengujian Kinerja'
            : 'Admin (mode lokal) · Hasil Pengujian Kinerja'
        }
        right={
          <>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                auth.available
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {auth.available ? 'Supabase tersambung' : 'Mode lokal'}
            </span>
            {auth.email && (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-600">
                {auth.email}
              </span>
            )}
          </>
        }
      />
      <main className="mx-auto max-w-7xl px-4 py-4">
        {!auth.available ? (
          <AdminPage email="mode-lokal" signOut={() => {}} mode="local" />
        ) : auth.loading ? (
          <p className="text-xs text-slate-500">Memeriksa sesi…</p>
        ) : auth.email ? (
          <AdminPage email={auth.email} signOut={auth.signOut} />
        ) : (
          <AdminLogin
            signIn={auth.signIn}
            loading={auth.loading}
            error={auth.error}
            available={auth.available}
          />
        )}
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
