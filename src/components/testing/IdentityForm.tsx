import { useState } from 'react'
import { AlertTriangle, Info, UserCheck } from 'lucide-react'

/**
 * Form identitas awal: Nama + NIM.
 * `interrupted` = ada sesi sebelumnya yang terputus; responden diberi tahu
 * bahwa memakai NIM yang sama akan melanjutkan sesi lama.
 */
export function IdentityForm({
  nama,
  nim,
  setNama,
  setNim,
  onStart,
  interrupted = false,
}: {
  nama: string
  nim: string
  setNama: (v: string) => void
  setNim: (v: string) => void
  onStart: () => void
  interrupted?: boolean
}) {
  const [error, setError] = useState<string | null>(null)

  const valid = nama.trim().length > 0 && nim.trim().length > 0

  return (
    <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">
          Pengujian Kinerja Dashboard
        </p>
        <h2 className="mt-1 text-base font-bold text-slate-900">Identitas responden</h2>
        <p className="mt-1 text-xs text-slate-500">
          Isi Nama dan NIM sebelum memulai. Data hanya digunakan untuk laporan praktikum.
        </p>
      </header>

      {interrupted && (
        <p className="mt-3 flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Sesi sebelumnya terputus (halaman di-refresh saat task berjalan). Task itu
            dihitung gagal. Lanjutkan dengan NIM yang sama, atau beri tahu penguji.
          </span>
        </p>
      )}

      <div className="mt-4 space-y-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">Nama Lengkap</span>
          <input
            type="text"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="mis. Budi Santoso"
            maxLength={80}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-brand-500"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">NIM</span>
          <input
            type="text"
            value={nim}
            onChange={(e) => setNim(e.target.value)}
            placeholder="mis. 21012345"
            maxLength={32}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums outline-none focus:border-brand-500"
          />
        </label>
      </div>

      {error && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-red-600">
          <AlertTriangle className="h-3.5 w-3.5" /> {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => {
          if (!valid) {
            setError('Nama dan NIM wajib diisi.')
            return
          }
          setError(null)
          onStart()
        }}
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
      >
        <UserCheck className="h-4 w-4" /> Lanjut
      </button>

      <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-3 w-3 shrink-0" />
        <span>
          Jawaban dikirim ke server penguji saat Anda menekan Submit SUS. Bila server tidak
          terjangkau, Anda bisa mengunduh berkas jawaban di layar penutup — simpan atau kirim
          ke penguji. Progres juga disimpan di browser ini, jadi refresh tidak menghapus
          semua jawaban.
        </span>
      </p>
    </div>
  )
}
