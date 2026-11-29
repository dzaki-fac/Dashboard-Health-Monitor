import { useState } from 'react'
import { AlertTriangle, Info, UserCheck } from 'lucide-react'

/** NIM wajib tepat 14 digit angka. */
const NIM_LENGTH = 14
const NIM_PATTERN = /^\d{14}$/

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

  const namaOk = nama.trim().length > 0
  const nimOk = NIM_PATTERN.test(nim.trim())

  return (
    <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">
          Pengujian Kinerja Dashboard
        </p>
        <h2 className="mt-1 text-base font-bold text-slate-900">Identitas responden</h2>
        <p className="mt-1 text-xs text-slate-500">
          Isi Nama dan NIM sebelum memulai. Data hanya digunakan untuk laporan.
        </p>
      </header>

      {interrupted && (
        <p className="mt-3 flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 p-2 text-[11px] text-red-700">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Sesi sebelumnya terputus karena halaman di-refresh saat task berjalan. Task itu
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
            placeholder="Haikal Bintang Trestanto"
            maxLength={80}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm outline-none focus:border-brand-500"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">NIM</span>
          <input
            type="text"
            inputMode="numeric"
            value={nim}
            onChange={(e) => {
              setNim(e.target.value)
              setError(null)
            }}
            placeholder="24060124130103"
            maxLength={NIM_LENGTH}
            aria-describedby="nim-help"
            className={`rounded-md border px-2.5 py-1.5 text-sm tabular-nums outline-none ${
              nim.length > 0 && !nimOk
                ? 'border-red-300 focus:border-red-500'
                : 'border-slate-300 focus:border-brand-500'
            }`}
          />
          <span id="nim-help" className="text-[10px] text-slate-400">
            NIM harus {NIM_LENGTH} digit angka ({nim.trim().length}/{NIM_LENGTH}).
          </span>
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
          if (!namaOk) {
            setError('Nama wajib diisi.')
            return
          }
          if (!nimOk) {
            setError(`NIM harus tepat ${NIM_LENGTH} digit angka.`)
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
          terjangkau, Anda bisa mengunduh berkas jawaban di layar penutup, lalu menyimpannya
          atau mengirimkannya ke penguji. Progres juga tersimpan di browser ini, jadi refresh
          tidak menghapus semua jawaban.
        </span>
      </p>
    </div>
  )
}
