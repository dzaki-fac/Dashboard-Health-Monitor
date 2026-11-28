import { BarChart3, Monitor, ShieldCheck, ListChecks } from 'lucide-react'

const DASHBOARD_POINTS = [
  {
    icon: BarChart3,
    title: 'Apa yang ditampilkan',
    body: 'Jumlah fasilitas kesehatan (RS Umum, RS Khusus, RS Bersalin, Puskesmas, Posyandu) di 27 kabupaten/kota Jawa Barat, tahun 2018–2024. Sumber: Dinas Kesehatan Provinsi Jawa Barat.',
  },
  {
    icon: BarChart3,
    title: 'Peta sebaran',
    body: 'Warna biru makin pekat = jumlah fasilitas makin banyak. Klik wilayah pada peta untuk memfilter seluruh dashboard.',
  },
  {
    icon: BarChart3,
    title: 'Grafik tren',
    body: 'Lima panel kecil, satu panel per jenis fasilitas, masing-masing dengan skala Y sendiri. Bandingkan arah dan pola, bukan tinggi antar panel.',
  },
  {
    icon: ListChecks,
    title: 'Peringkat & komposisi',
    body: 'Peringkat wilayah memakai batang horizontal (Top 5/10/Semua, Tertinggi/Terendah). Komposisi berupa 100% stacked bar tanpa Posyandu, karena jumlahnya jauh lebih besar dan menutupi jenis lain.',
  },
  {
    icon: BarChart3,
    title: 'Pertumbuhan & filter',
    body: 'Pertumbuhan = persentase perubahan jumlah fasilitas 2018 → 2024 per jenis. Filter global (tahun fokus, jenis fasilitas, kabupaten/kota, tombol Reset) memengaruhi semua komponen.',
  },
]

const RULES = [
  'Kerjakan sendiri. Penguji mendampingi hanya untuk mengawasi, bukan membantu menjawab — jangan bertanya jawaban atau mencari di internet.',
  'Disarankan mengerjakan di laptop, bukan ponsel: peta dan lima panel tren jauh lebih jelas di layar lebar (saran, bukan keharusan).',
  'Jangan refresh atau menutup tab saat task berjalan - task itu ditandai terputus dan dihitung salah, lalu pengujian lanjut ke task berikutnya.',
  'Setiap task: baca soal dengan tenang (timer belum berjalan), lalu tekan Mulai. Timer berhenti saat Kirim.',
  'Target waktu ≤ 30 detik per task. Melebihi target dicatat, bukan berarti otomatis gagal.',
  'Jika tidak tahu jawabannya, boleh menyerah — tidak ada sanksi nilai, dan Anda tetap lanjut ke task berikutnya.',
  'Baca baik-baik nama wilayah. Ada Kabupaten dan Kota dengan nama mirip (mis. Kabupaten Sukabumi vs Kota Sukabumi, Kabupaten Bogor vs Kota Bogor) — nilainya sangat berbeda.',
  'Setelah 5 task, Anda mengisi 10 pernyataan SUS (skala 1–5) tentang pengalaman memakai dashboard ini.',
]

/**
 * Layar pengantar: ringkasan dashboard + peraturan pengujian.
 * Tombol lanjut langsung aktif (tanpa jeda / syarat scroll).
 */
export function IntroScreen({ nama, onStart }: { nama: string; onStart: () => void }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-brand-700">
          Pengujian Kinerja Dashboard · ISO 9241-11
        </p>
        <h2 className="mt-1 text-lg font-bold text-slate-900">
          Halo, {nama || 'Responden'} — baca sebentar, lalu mulai
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Anda akan menyelesaikan <strong>5 task</strong> yang masing-masing memakai satu
          diagram pada dashboard, lalu mengisi <strong>10 pernyataan SUS</strong>.
          Total sekitar 10–15 menit.
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
          <Monitor className="h-4 w-4 text-brand-700" /> Ringkasan dashboard
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          <strong>Jabar Health Monitor</strong> menampilkan jumlah fasilitas kesehatan di
          27 kabupaten/kota Jawa Barat, tahun 2018–2024. Sumber data: Dinas Kesehatan
          Provinsi Jawa Barat.
        </p>
        <ul className="mt-3 space-y-2.5">
          {DASHBOARD_POINTS.map((p) => (
            <li key={p.title} className="flex gap-2.5">
              <p.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
              <div>
                <p className="text-xs font-semibold text-slate-800">{p.title}</p>
                <p className="text-xs leading-relaxed text-slate-600">{p.body}</p>
              </div>
            </li>
          ))}
        </ul>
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
          nama yang mirip. Pastikan yang Anda pilih benar-benar sesuai soal.
        </p>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onStart}
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800"
        >
          Saya sudah membaca — Mulai
        </button>
      </div>
    </div>
  )
}
