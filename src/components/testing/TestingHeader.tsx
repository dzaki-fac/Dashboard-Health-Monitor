import { Activity } from 'lucide-react'
import type { ReactNode } from 'react'

const NAV = ['Overview', 'Analisis Wilayah', 'Kualitas Data', 'Metodologi']

/**
 * Navbar tiruan untuk halaman pengujian & admin. Halaman ini terpisah dari
 * dashboard asli (`index.html`) agar bundle dashboard tetap ringan, tetapi
 * konteks visualnya tetap sama.
 */
export function TestingHeader({ right, note }: { right?: ReactNode; note?: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-brand-900">
              Jabar Health Monitor
            </h1>
            <p className="text-[11px] text-slate-500">
              {note ?? 'Persebaran Fasilitas Kesehatan Jawa Barat, 2018–2024'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav className="hidden gap-1 rounded-lg bg-slate-100 p-1 sm:flex">
            {NAV.map((n) => (
              <span
                key={n}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-400"
                title="Navigasi dashboard tidak aktif di halaman pengujian"
              >
                {n}
              </span>
            ))}
          </nav>
          {right}
        </div>
      </div>
    </header>
  )
}
