import { AlertTriangle, Monitor, ShieldCheck } from 'lucide-react'
import { CONSENT_TEXT } from '../../lib/testingConsent'

const RULES = [
  'Disarankan mengerjakan di laptop, bukan ponsel, karena peta dan panel tren jauh lebih jelas di layar lebar. Ini saran, bukan keharusan.',
  'Jangan refresh atau menutup tab saat task berjalan. Task itu ditandai terputus dan dihitung salah, lalu pengujian lanjut ke task berikutnya.',
  'Setiap task: baca soal dengan tenang karena timer belum berjalan, lalu tekan Mulai. Timer berhenti saat Kirim.',
  'Target waktu maksimal 30 detik per task. Melebihi target akan dicatat, tetapi tidak otomatis dianggap gagal.',
  'Jika tidak tahu jawabannya, boleh menyerah. Tidak ada sanksi nilai dan Anda tetap lanjut ke task berikutnya.',
  'Baca baik-baik nama wilayah. Ada Kabupaten dan Kota dengan nama mirip, misalnya Kabupaten Sukabumi dan Kota Sukabumi. Nilainya sangat berbeda.',
  'Klik diagram yang sesuai soal. Menekan diagram lain (misalnya menekan grafik komposisi padahal soal menyebut grafik tren) tercatat sebagai salah klik untuk analisis penguji, bukan penalti nilai.',
  'Setelah 6 task, Anda mengisi 10 pernyataan SUS dengan skala 1 sampai 5 tentang pengalaman memakai dashboard ini.',
]

/**
 * Layar pengantar: ringkasan dashboard + peraturan pengujian + pernyataan
 * kesediaan. Tombol Mulai mati sampai pernyataan dicentang, tetapi tetap tanpa
 * jeda waktu dan tanpa syarat scroll.
 */
export function IntroScreen({
  nama,
  consent,
  onConsentChange,
  onStart,
}: {
  nama: string
  consent: boolean
  onConsentChange: (checked: boolean) => void
  onStart: () => void
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-brand-700">
          Pengujian Kinerja Dashboard · ISO 9241-11
        </p>
        <h2 className="mt-1 text-lg font-bold text-slate-900">
          Halo, {nama || 'Responden'}. Baca sebentar, lalu mulai
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Anda akan menyelesaikan <strong>6 task</strong> yang masing-masing memakai satu
          diagram pada dashboard, lalu mengisi <strong>10 pernyataan SUS</strong>. Total
          sekitar 12 sampai 18 menit.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Monitor className="h-4 w-4 text-brand-700" /> Ringkasan dashboard
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          <strong>Jabar Health Monitor</strong> menampilkan jumlah fasilitas kesehatan (RS
          Umum, RS Khusus, RS Bersalin, Puskesmas, Posyandu) di 27 kabupaten/kota Jawa Barat
          pada 2018–2024, bersumber dari Dinas Kesehatan Provinsi Jawa Barat. Enam
          diagramnya sama seperti dashboard utama: <strong>tren</strong> per jenis dengan
          skala Y sendiri, <strong>peta sebaran</strong> (klik wilayah untuk memfilter),{' '}
          <strong>peringkat</strong> wilayah, <strong>pertumbuhan</strong> 2018–2024,{' '}
          <strong>komposisi</strong> 100% stacked bar tanpa Posyandu, dan{' '}
          <strong>kualitas data</strong> — heatmap jenis × tahun yang makin merah saat makin
          banyak{' '}
          <span className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">
            zero_suspected
          </span>{' '}
          (angka nol yang diduga kesenjangan pelaporan, jadi perlu verifikasi, bukan bukti
          kesalahan). Filter global memengaruhi semua diagram kecuali heatmap, dan tiap kartu
          ditandai nomor task-nya.
        </p>
      </section>

      <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
          <ShieldCheck className="h-4 w-4" /> Peraturan pengujian
        </h3>
        <ol className="mt-2 space-y-1.5 pl-4 text-xs leading-relaxed text-amber-900">
          {RULES.map((r, i) => (
            <li key={i} className="list-decimal">
              {r}
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-md border border-amber-300 bg-white/70 px-2 py-1.5 text-[11px] text-amber-800">
          ⚠ Ada wilayah bernama <strong>Kabupaten</strong> dan <strong>Kota</strong> dengan
          nama yang mirip. Pastikan wilayah yang Anda pilih benar-benar sesuai soal.
        </p>
      </section>

      <section className="rounded-xl border border-brand-200 bg-white p-4 shadow-sm">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <ShieldCheck className="h-4 w-4 text-brand-700" /> Pernyataan kesediaan
        </h3>
        <label className="mt-2 flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700"
          />
          <span className="text-xs leading-relaxed text-slate-700">{CONSENT_TEXT}</span>
        </label>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {!consent && (
          <span className="flex items-center gap-1.5 text-[11px] text-amber-700">
            <AlertTriangle className="h-3.5 w-3.5" /> Centang pernyataan kesediaan di atas
            untuk melanjutkan.
          </span>
        )}
        <button
          type="button"
          onClick={onStart}
          disabled={!consent}
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand-700"
        >
          Mulai
        </button>
      </div>
    </div>
  )
}
