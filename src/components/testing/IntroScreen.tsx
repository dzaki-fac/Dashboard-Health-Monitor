import { BarChart3, Monitor, ShieldCheck, ListChecks } from 'lucide-react'

const DASHBOARD_POINTS = [
  {
    icon: BarChart3,
    title: 'Apa yang ditampilkan',
    body: 'Jumlah fasilitas kesehatan (RS Umum, RS Khusus, RS Bersalin, Puskesmas, Posyandu) di 27 kabupaten/kota Jawa Barat pada tahun 2018 sampai 2024. Sumber datanya Dinas Kesehatan Provinsi Jawa Barat.',
  },
  {
    icon: BarChart3,
    title: 'Tren fasilitas 2018–2024',
    body: 'Lima panel kecil, satu panel untuk setiap jenis fasilitas, dan masing-masing punya skala Y sendiri. Bandingkan arah serta polanya, bukan tinggi antar panel. Tahun tanpa nilai valid digambar sebagai garis putus, bukan nol.',
  },
  {
    icon: BarChart3,
    title: 'Persebaran wilayah (peta)',
    body: 'Warna biru yang makin pekat menandakan jumlah fasilitas yang makin banyak. Klik wilayah pada peta untuk memfilter seluruh dashboard.',
  },
  {
    icon: ListChecks,
    title: 'Peringkat wilayah',
    body: 'Batang horizontal peringkat kabupaten/kota (Top 5, Top 10, Semua, Tertinggi, Terendah). Nilai seri mendapat peringkat sama, dan batang biru muda berarti data wilayah itu belum lengkap.',
  },
  {
    icon: BarChart3,
    title: 'Pertumbuhan 2018–2024',
    body: 'Persentase perubahan jumlah fasilitas dari 2018 ke 2024 untuk setiap jenis. Bertanda N/A bila angka dasar 2018 nol atau periodenya tidak tersedia.',
  },
  {
    icon: ListChecks,
    title: 'Komposisi jenis per wilayah',
    body: 'Komposisi berupa 100% stacked bar tanpa Posyandu, karena jumlah Posyandu jauh lebih besar dan menutupi jenis lain. Segmen abu-abu berarti kategori tidak tersedia.',
  },
  {
    icon: BarChart3,
    title: 'Kualitas data (heatmap)',
    body: 'Heatmap jenis fasilitas × tahun yang menunjukkan sebaran status data. Sel makin merah berarti makin banyak zero_suspected, yaitu angka nol yang diduga kesenjangan pelaporan di wilayah itu. Merah bukan bukti kesalahan, hanya perlu verifikasi ke produsen data. Heatmap memakai dataset penuh, tidak ikut filter.',
  },
  {
    icon: BarChart3,
    title: 'Filter global',
    body: 'Tahun fokus, jenis fasilitas, kabupaten/kota, dan tombol Reset di atas diagram memengaruhi semua komponen, kecuali heatmap Kualitas Data yang selalu memakai dataset penuh.',
  },
]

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
          Diagram di halaman pengujian disusun <strong>sama seperti dashboard utama</strong>:
          tren dan peta di atas, lalu peringkat dan pertumbuhan, lalu komposisi dan
          kualitas data. Nomor task ditandai pada tiap kartu.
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
          nama yang mirip. Pastikan wilayah yang Anda pilih benar-benar sesuai soal.
        </p>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onStart}
          className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800"
        >
          Saya sudah membaca, mulai
        </button>
      </div>
    </div>
  )
}
