# Jabar Health Monitor

Dashboard interaktif **Pemantauan dan Analisis Persebaran Fasilitas Kesehatan Jawa Barat, 2018–2024** untuk proyek *Perancangan Dashboard Smart City* (Visualisasi Data). Dibangun dengan pendekatan **Goal-Driven**: setiap visualisasi menjawab satu Critical Business Question (CBQ) melalui KPI yang didefinisikan eksplisit — bukan grafik "karena kolomnya ada".

Seluruh angka dihitung saat runtime dari `src/data/healthcare_dashboard_ready.csv` (hasil pipeline cleaning `smart-city-clean-data/`). **Tidak ada angka dummy atau hasil analisis yang di-hardcode.**

## Cara menjalankan

```bash
npm install
npm run dev        # buka http://localhost:5173
```

Tiga entry terpisah (dashboard asli tidak memuat Supabase):

| URL | Isi |
|---|---|
| `/` | Dashboard publik (Overview, Analisis Wilayah, Kualitas Data, Metodologi) |
| `/testing.html` | Modul pengujian kinerja Level 4 (6 task + SUS) untuk responden |
| `/admin.html` | Panel penguji: rekap, detail, kecualikan/hapus, ekspor CSV |

Modul pengujian tetap berjalan **tanpa Supabase** (mode lokal, data disimpan di
browser + bisa diekspor CSV). Untuk mode server, lihat
[Supabase](#supabase-penyimpanan-hasil-pengujian).

Perintah lain:

```bash
npm test           # unit test + test integrasi dataset + modul pengujian (vitest)
npm run build      # build produksi (tsc + vite build)
npm run preview    # pratinjau hasil build
```

## Tech stack

React 19 + Vite + TypeScript · Tailwind CSS v4 · Recharts · Leaflet + React Leaflet · Lucide React · Papa Parse · Vitest. Modul pengujian menambahkan **`@supabase/supabase-js`** (hanya dimuat oleh `/testing.html` dan `/admin.html`).

## Struktur folder

```text
index.html                            # entry dashboard publik
testing.html                          # entry modul pengujian (responden)
admin.html                            # entry panel penguji
supabase/migrations/0001_testing.sql   # skema + RLS (jalankan sekali)
src/
├── components/
│   ├── layout/Header.tsx            # header + navigasi 4 halaman
│   ├── filters/GlobalFilters.tsx    # filter global + Reset
│   ├── scorecards/Scorecards.tsx    # Zona atas: 5 KPI cards
│   ├── charts/
│   │   ├── TrendChart.tsx           # CBQ 1 — line chart (satu skala Y, semua jenis)
│   │   ├── RankChart.tsx            # CBQ 2 — horizontal bar peringkat
│   │   ├── GrowthChart.tsx          # CBQ 3 — diverging bar 2018–2024
│   │   ├── CompositionChart.tsx     # CBQ 4 — 100% stacked (tanpa Posyandu)
│   │   └── QualityHeatmap.tsx       # CBQ 5 — heatmap kualitas data
│   ├── map/ChoroplethMap.tsx        # choropleth 27 kab/kota (Leaflet)
│   ├── testing/                     # komponen khusus modul pengujian
│   │   ├── IdentityForm.tsx         # Nama + NIM
│   │   ├── IntroScreen.tsx          # ringkasan dashboard + peraturan uji
│   │   ├── TaskPanel.tsx            # soal, jawaban, Mulai/Kirim/Menyerah
│   │   ├── SearchSelect.tsx         # dropdown dengan pencarian + badge Kab./Kota
│   │   ├── SusForm.tsx              # 10 pernyataan SUS (Likert 1–5)
│   │   ├── TestingHeader.tsx        # navbar tiruan (non-aktif)
│   │   └── ThankYouScreen.tsx
│   └── ui/primitives.tsx            # Card, Badge, tooltip, loading/error/empty state
├── hooks/
│   ├── useDataset.ts                # memuat CSV + GeoJSON, state loading/error
│   ├── useFilters.tsx               # konteks filter global + cakupan turunannya
│   ├── useTestingSession.ts         # state 6 task, timer, grader, resume
│   └── useAdminAuth.ts              # login Supabase untuk penguji
├── lib/
│   ├── dataLoader.ts                # parse CSV, validasi kolom, normalisasi GeoJSON
│   ├── aggregations.ts              # agregasi berkontrak kelengkapan + CBQ 1-5
│   ├── kpiCalculations.ts           # 5 KPI scorecard
│   ├── format.ts                    # formatter angka & skala warna
│   ├── testingTasks.ts              # 5 soal + kunci jawaban (dihitung dari CSV)
│   ├── testingGrade.ts              # parser angka + penilaian + syarat filter
│   ├── sus.ts                       # 10 item baku + rumus Brooke
│   ├── testingSummarize.ts          # completion / time-on-task / SUS per task
│   ├── testingStore.ts              # insert/select/exclude/delete Supabase + buffer
│   ├── testingDraft.ts              # progres di localStorage (tahan refresh)
│   ├── testingExport.ts             # generator CSV
│   ├── supabaseClient.ts            # client lazy (null bila env kosong)
│   └── __tests__/                   # unit test + test integrasi dataset aktual
├── pages/                           # Overview, Region, Quality, Methodology, Testing, Admin
├── data/
│   ├── healthcare_dashboard_ready.csv   # dataset hasil cleaning (945 baris)
│   └── jabar_kabkota.geojson            # batas 27 kab/kota (properti KDPKAB/WADMKK)
├── testing/main.tsx                 # entry modul pengujian
├── admin/main.tsx                   # entry panel penguji
├── types/index.ts
├── App.tsx
└── main.tsx
```

## Cara mengganti dataset

Timpa `src/data/healthcare_dashboard_ready.csv` dengan file baru yang kolomnya sama
(lihat `src/lib/dataLoader.ts` → `REQUIRED_COLUMNS`). Loader memvalidasi kolom wajib,
domain `status_verifikasi`, dan konsistensi `valid_positive` ↔ `jumlah_faskes_viz`;
data tidak valid memunculkan **error state**, bukan angka salah. Pratinjau audit
dataset (total baris, distribusi status) tampil di halaman **Kualitas Data**.

## Cara memasukkan GeoJSON

Timpa `src/data/jabar_kabkota.geojson`. Format yang didukung: FeatureCollection dengan
properti `KDPKAB` (format `"32.01"`) dan `WADMKK` (nama resmi), yang dinormalisasi otomatis
menjadi `kode_kabupaten_kota` BPS (3201–3279) + `nama_kabupaten_kota`. Join ke data
memakai kode (bukan nama), dan ketidakcocokan dilaporkan di banner kuning atas.

## Cara menghitung KPI (logika)

Semua logika terpisah dari komponen React (mudah diuji, ada di `lib/`):

- **Kontrak agregasi** (`aggregate`): setiap hasil memuat `value` (jumlah nilai
  tersedia), `expectedRecords`, `validRecords`, `suspectedRecords`, `isComplete`.
  Nilai NaN **tidak dijumlahkan diam-diam**; bila `isComplete = false`, UI
  menandai **"Data belum lengkap"** dan nilai parsial tidak diklaim sebagai total.
- **KPI cards** (`kpiCalculations.ts`): Total Fasilitas; Pertumbuhan 2018–2024
  (cakupan tetap 2018–2024, `N/A` + alasan bila dasar ≤ 0 atau periode tak tersedia);
  Wilayah Teramati; Proporsi Baris Positif (tooltip: *bukan ukuran kelengkapan
  pelaporan resmi*); Data Perlu Verifikasi (`zero_suspected`).
- **Ranking** (`rankByRegion`): competition ranking — nilai seri = peringkat sama;
  wilayah tanpa nilai valid tidak diberi peringkat.
- **Growth** (`growthForScope`): `(N2024 − N2018) / N2018 × 100%`, hanya bila
  `N2018 > 0` dan kedua periode tersedia; peringkat nilai parsial diberi tanda ⚠.
- **Komposisi** (`compositionByRegion`): share dihitung terhadap **denominasi
  minimal** = nilai tersedia + 1 unit per kategori `zero_suspected`, sehingga
  wilayah yang tidak lengkap **tidak dinormalisasi menjadi 100%** (segmen abu-abu).
  Posyandu dikecualikan hanya dari analisis komposisi.
- **Kualitas data** (`qualityMatrix`): matriks jenis × tahun dari dataset penuh.

## Perlakuan nilai nol

| Status | Nilai asli | `jumlah_faskes_viz` | Perlakuan UI |
|---|---|---|---|
| `valid_positive` | dipakai | nilai | apa adanya |
| `zero_unverified` | 0 (dipertahankan) | 0 | dihitung 0, ditandai belum terverifikasi |
| `zero_suspected` | 0 (dipertahankan) | **NaN** | dikecualikan dari KPI; badge "Data belum lengkap"; tidak pernah ditampilkan sebagai 0 |
| `zero_confirmed` | 0 | 0 | (belum muncul di dataset ini) |
| `missing_source` | — | NaN | data tidak tersedia (skema disiapkan) |

Distribusi aktual (diverifikasi oleh test): 678 `valid_positive`, 199
`zero_unverified`, 68 `zero_suspected` dari 945 baris.

## Layout Overview (tiga zona, sesuai rancangan laporan)

Tab **Overview** memuat seluruh visualisasi utama 5 CBQ dalam satu halaman:

- **Zona atas** — 5 KPI scorecards + filter global (Overview First).
- **Zona tengah** — grid 2 kolom: Line chart tren (CBQ 1) · Choropleth peta (persebaran).
- **Zona bawah** — grid 2 kolom responsif: Peringkat wilayah (CBQ 2) · Growth diverging
  (CBQ 3) · Komposisi 100% stacked (CBQ 4) · Heatmap kualitas data (CBQ 5).

Semua kartu di Overview memakai ulang komponen chart yang sama dengan tab analisis
mendalam (satu sumber logika di `lib/`, tanpa duplikasi). Tab lain tetap tersedia
untuk analisis per CBQ yang lebih dalam (tabel rincian, toggling metrik, pencarian).

## Penerapan Munzner Level 3 & Rules of Thumb

- **What**: tables (dataset) → tren = 1D temporal + 1D magnitude; peringkat = 1D
  kategorikal + 1D magnitude; komposisi = 1D kategorikal dalam wilayah; kualitas
  data = 2D matrix (jenis × tahun).
- **Why**: discover distribution/trends, locate extremes, compare growth,
  identify composition, verify data quality.
- **Idiom & encoding**: line+point (position X temporal, position Y magnitude,
  color hue identity); bar (length = magnitude); diverging bar (baseline 0);
  choropleth (color luminance, spatial region); heatmap (color saturation).
- **No unjustified 3D**: semua 2D.
- **Eyes beat memory**: KPI bersandingan, warna kategori konsisten global
  (`JENIS_COLORS`), sumbu berlabel, perbandingan dalam satu tampilan.
- **Shneiderman's Mantra**: Overview first (scorecards) → Zoom & Filter (filter
  global, klik peta, toggle legend, Top-5/10/Semua) → Details on demand
  (tooltip, klik sel heatmap → daftar wilayah, tabel observasi dengan pencarian).

Dokumentasi lengkap (termasuk tabel pemetaan CBQ → KPI → Idiom → Marks → Why)
ada di halaman **Metodologi** di dalam aplikasi.

## Fitur interaktif

- Filter global: tahun fokus (default 2024), jenis, kabupaten/kota, Reset —
  memengaruhi semua komponen; grafik tren tetap menampilkan 2018–2024 dengan
  penanda garis "fokus {tahun}".
- Legend tren interaktif (klik nama jenis untuk menyembunyikan seri); garis terputus
  pada tahun tanpa nilai (Posyandu 2019 tidak digambar sebagai 0). Tren memakai
  **small multiples**: satu panel per jenis dengan skala Y sendiri, karena rasio
  magnitudo antar jenis mencapai ±770:1 (Posyandu ±54.000 vs RS Khusus ±70) sehingga
  satu skala bersama membuat semua jenis selain Posyandu menempel di nol. Yang
  dibandingkan adalah bentuk tren, bukan tinggi antar panel.
- Peta: hover tooltip rinci, klik wilayah = set filter kabupaten, legend skala
  biru + kategori "tanpa nilai valid (≠ 0)".
- Peringkat: Top 5/10/Semua, tertinggi/terendah, tanda parsial.
- Heatmap: pilih metrik (suspected/unverified/positif), klik sel → daftar 27
  wilayah dengan status per wilayah.
- Tabel observasi di halaman Kualitas Data: filter status + pencarian.

## Test

`npm test` menjalankan test (vitest) yang mencakup 8 kasus wajib agregasi:
(1) data lengkap, (2) sebagian NaN, (3) seluruh NaN → value null bukan 0,
(4) dasar growth = 0 → N/A + alasan, (5) ranking nilai seri, (6) wilayah tidak
ada di GeoJSON, (7) dataset kosong, (8) filter tanpa hasil — plus test
**integrasi terhadap CSV & GeoJSON aktual** (945 baris; distribusi status;
Posyandu 2019 null; join 27/27 cocok; growth per jenis).

Test modul pengujian mengunci kunci jawaban terhadap dataset asli (bila CSV
diganti, test gagal — bukan diam-diam salah menilai):

- **Ground truth**: T1 Kab. Bogor 5.284 · T2 RS Khusus 2023 = 56 · T3 peringkat 4
  = Kab. Sukabumi 3.635 · T4 Garut 2022 = 9,46% / 90,54% · T5 Puskesmas +3,46%
  · T6 zero_suspected terbanyak = Posyandu 2019 (27 sel).
  Termasuk penanda wilayah kembar Kabupaten/Kota (Bogor, Sukabumi, Bandung,
  Tasikmalaya, Cirebon, Bekasi).
- **Penilaian**: parser angka menerima `9,5` / `9.46` / `5.284` / `90,5%` tetapi
  menolak `abc123`; toleransi tampilan ±0,2 persen dan ±0,5 unit; Kabupaten
  Sukabumi (3202) tidak lolos bila yang dipilih Kota Sukabumi (3272).
- **SUS**: rumus Brooke, termasuk perilaku straight-lining (semua 5 → 50).
- **Ringkasan & CSV**: pembagian nol menghasilkan `null` (bukan 0), sesi yang
  dikecualikan tidak masuk rekap, satu baris CSV per task.

## Modul Pengujian Kinerja (Level 4)

Implementasi **Munzner Level 4** / *task-based usability testing* + System Usability
Scale, sesuai lembar praktikum. **Level 3 (Fleiss' κ) tidak diimplementasikan.**

| Aspek | Isi |
|---|---|
| Responden | N = 20, identitas **Nama + NIM** (NIM wajib 14 digit angka) |
| Persona | **Tidak dibagi** (keputusan lisan dosen) — 6 task identik untuk semua |
| Task | 6 task, satu per diagram; timer *idle → Mulai → Kirim*; tombol **Menyerah** |
| Target | Completion Rate ≥ 90% · Time-on-Task ≤ 30 s · SUS ≥ 75 |
| SUS | 10 pernyataan baku, Likert 1–5, rumus Brooke, skor 0–100 |

> **Catatan Luaran #2** (tabel komparasi antar persona) **ditiadakan** karena
> pembagian persona tidak dipakai — atas keputusan lisan dosen pengampu.

### Kunci jawaban (dihitung dari CSV saat runtime)

Nama diagram di tabel ini sama persis dengan judul kartu di dashboard, label
task di panel soal, tabel admin, dan CSV (`CHART_LABEL` di
`src/lib/testingCharts.ts` adalah satu-satunya sumbernya).

| Task | Diagram | Kunci jawaban |
|---|---|---|
| T1 | Persebaran Wilayah 2024 | Kab. Bogor (3201) · **5.284** unit |
| T2 | Tren Fasilitas 2018–2024 | **2023** · **56** unit (RS Khusus — minimum unik; RS Umum tidak dipakai karena 2019 parsial) |
| T3 | Peringkat Wilayah 2024 | **Kab. Sukabumi** (3202) · **3.635** unit (peringkat 4 tertinggi) |
| T4 | Komposisi Jenis per Wilayah (Garut 2022) | **9,5%** RS Umum · **90,5%** Puskesmas (Posyandu dikecualikan dari chart) |
| T5 | Pertumbuhan 2018–2024 (Puskesmas) | **3,5%** (1.069 → 1.106 = 3,46%) |
| T6 | Kualitas Data | **Posyandu** · **2019** · **27 sel** (zero_suspected terbanyak) |

Penilaian toleran terhadap pembulatan tampilan (1 desimal): `9,5` dan `9,46`
sama-sama benar. T6 dinilai pada jenis fasilitas, tahun, dan jumlah sel sekaligus.

### Error rate (salah klik & salah filter)

Mekanisme yang dulu ditunda sekarang aktif dan dihitung otomatis:

| Metrik | Rumus |
|---|---|
| `chartClicks` | jumlah klik pada kartu diagram saat timer berjalan |
| `errorCount` | salah klik diagram + salah filter saat submit, per task |
| error rate | `(salah klik + salah filter) / (klik diagram + jumlah submit)` × 100 |

**Salah klik**: setiap kartu diagram mencatat kliknya sendiri. Soal T2 meminta
**Tren Fasilitas 2018–2024**; menekan kartu **Komposisi Jenis per Wilayah**
tercatat sebagai satu kesalahan dengan keterangan "soal meminta Tren Fasilitas
2018–2024, yang diklik Komposisi Jenis per Wilayah". Klik di kartu yang benar
hanya menambah penyebut, bukan kesalahan. Klik sebelum menekan **Mulai** tidak
dihitung.

**Salah filter**: saat **Kirim** pada T4/T5, snapshot filter dibandingkan dengan
syarat soal. Submit tetap tidak diblokir (aturan sebelumnya), tetapi filter yang
salah tercatat sebagai satu kesalahan beserta selisihnya. **Menyerah** tidak
diperiksa filter supaya tidak terhitung dua kali.

Sesi lama (5 task, `error_count = null`) tetap terbaca dan dilaporkan `N/A`,
bukan 0% yang menyesatkan.

### Pencegahan salah pilih Kabupaten/Kota

Enam pasangan wilayah bernama kembar (Bogor, Sukabumi, Bandung, Tasikmalaya,
Cirebon, Bekasi). Dropdown memberi **badge `KAB.` / `KOTA`**, memunculkan
**kedua** opsi saat dicari, dan menampilkan peringatan inline. Penilaian tetap
jujur: kode berbeda = salah.

### Alur layar pengujian

1. **Identitas** — Nama + NIM (tepat 14 digit angka).
2. **Pengantar** — ringkasan dashboard satu paragraf (isi data, keenam diagram
   termasuk **kualitas data**, arti `zero_suspected`, dan perilaku filter),
   peraturan pengujian, lalu **pernyataan kesediaan** yang wajib dicentang.
   Tombol **Mulai** nonaktif sampai kotak itu dicentang; waktu centang
   (`consent_at`) dan versi kalimatnya (`consent_version`) ikut tersimpan
   sebagai bukti untuk lampiran etika. Tanpa jeda waktu dan tanpa syarat scroll.
3. **Task** — panel soal **menempel di atas filter global** dan tetap terbaca saat
   halaman digulir. Sebelum menekan **Mulai** hanya teks soal yang tampil;
   keenam diagram baru dirender setelah timer berjalan, jadi jawaban tidak bisa
   diintip lebih dulu. Kartu diagram disusun **mengikuti dashboard utama**
   (tren+peta, peringkat+pertumbuhan, komposisi+kualitas data) dan diberi chip
   `Task n`, sementara nomor task serta kunci jawaban tidak berubah.
4. **SUS** — 10 pernyataan, opsi terpilih ditandai highlight biru muda.

Syarat filter pada T4 dan T5 bersifat **anjuran**, bukan penghalang: responden
yang lupa memasang filter tetap bisa menekan **Kirim** dan jawabannya dinilai
salah. Dengan begitu alur pengujian tidak pernah macet karena tombol nonaktif.

### Contoh jawaban

Placeholder isian sengaja dibuat netral (mis. `1000`, `11,1`, `88,9`, `1,5`)
supaya tidak membocorkan kunci jawaban seperti 5.284 atau 9,5.

### Tahan refresh

Progres disimpan di `localStorage` setiap state berubah. Refresh saat timer
berjalan menandai task itu **terputus** (`interrupted`, dihitung gagal) dan
melanjutkan ke task berikutnya — persis aturan di layar pengantar. Jumlah
interupsi ikut tersimpan dan tampil di panel admin.

### Persetujuan responden

Kalimat dan versinya ada di satu tempat, `src/lib/testingConsent.ts`. Bila
redaksinya diubah, naikkan `CONSENT_VERSION`; sesi lama tetap terbaca dengan
versi yang tercatat saat itu.

Sesi yang ada **sebelum** pernyataan ini ditambahkan tetap dicatat setuju oleh
migrasi `0005_consent.sql`: `consent_at = started_at` dan
`consent_version = 'v1'`, sama dengan sesi baru. Persetujuan responden lama
memang sudah diberikan, hanya pernyataannya belum sempat tampil di aplikasi.

Bukti centang ikut terbawa ke semua jalur ekspor: baris **Persetujuan** dan
kalimat lengkap yang disetujui tampil di detail sesi (dan di "Salin detail"),
sementara CSV mendapat empat kolom di akhir: `consent` (1/0), `consent_at`,
`consent_version`, dan `consent_text` berisi kalimat yang disetujui. Kolom lama
tidak bergeser, jadi template Excel yang sudah ada tetap terbaca.

Bila migrasi itu belum dijalankan, insert tetap berhasil tetapi catatan
persetujuan dibuang otomatis (`insertRow` di `src/lib/testingStore.ts`) dan
pesan di layar penutup menyebutkan bahwa migrasi belum dijalankan. Jawaban
responden tidak pernah hilang karena satu kolom catatan.

## Supabase (penyimpanan hasil pengujian)

Modul tetap berjalan tanpa Supabase. Untuk menyimpan terpusat:

1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, tempel seluruh isi
   `supabase/migrations/0001_testing.sql`, lalu **Run**. Project yang sudah
   pernah memakai versi lama cukup menjalankan `0003_insert_authenticated.sql`
   (menambah izin INSERT untuk role `authenticated`) lalu
   `0004_six_tasks.sql` (mengizinkan sesi 6 task; tanpa itu penyimpanan
   ditolak `new row violates row-level security policy`), lalu
   `0005_consent.sql` (menambah kolom `consent_at`/`consent_version` dan
   mencatat persetujuan sesi lama dengan versi `v1`).
3. **Authentication → Users → Add user**: buat akun penguji (email + password).
4. Ganti email contoh di dalam migrasi (`testing_admins`) dengan email penguji
   tersebut, lalu jalankan ulang baris `insert` itu saja.
5. Salin `.env.example` → `.env.local` dan isi:

   ```ini
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon public key>
   ```

6. Jalankan ulang `npm run dev`. Badge di header `/admin.html` berubah menjadi
   **"Supabase tersambung"** (halaman pengujian tidak menampilkan badge ini).

**Keamanan (RLS, bukan kunci rahasia):**

- `anon` **hanya boleh INSERT** — tidak bisa membaca, mengubah, atau menghapus.
  Anon key aman berada di bundle karena itu memang kunci publik.
- **GRANT tabel wajib** dan terpisah dari RLS. RLS hanya menyaring baris;
  Postgres memeriksa GRANT lebih dulu, jadi tanpa `grant insert ... to anon`
  insert responden gagal `42501 permission denied` walaupun policy-nya benar.
  Sudah termasuk di `0001_testing.sql`; project lama pakai `0002_grants.sql`
  lalu `0003_insert_authenticated.sql`.
- **Insert responden memakai client anon terpisah** (`getSupabaseAnon`).
  Halaman pengujian dan admin satu origin, jadi client yang menyimpan sesi
  login penguji akan mengirim insert sebagai role `authenticated`. Dulu itu
  membuat penyimpanan gagal hanya di browser yang pernah login admin, sehingga
  gejalanya "kadang masuk, kadang tidak". Jangan satukan kedua client itu.
- Hanya email di tabel `testing_admins` yang boleh `select`/`update`/`delete`.
  Fungsi `is_testing_admin()` memakai `SECURITY DEFINER`, tanpa itu RLS akan
  memblokir pembacaan tabel admin sendiri dan seluruh policy jadi mati.
  Kalau panel admin kosong padahal data masuk, periksa email Anda di tabel itu;
  panel akan menampilkan spanduk merah bila akun belum terdaftar.
- **Jangan pernah** menaruh `service_role` key di `.env.local` aplikasi ini.

**Buffer & pemulihan:** setiap sesi ditulis ke `localStorage` sebelum request;
bila insert gagal (jaringan lab putus / Supabase pause), data tetap ada dan
tombol **Sinkronkan** di panel admin mengirim ulang. Ekspor CSV selalu tersedia
sebagai cadangan. Bila server tetap tidak terjangkau, layar penutup responden
menampilkan tombol **Unduh jawaban (JSON)** — berkas itu dikirim manual ke
penguji (WhatsApp/email) lalu diimpor di panel admin (**Impor JSON**).

## Panel Admin (`/admin.html`)

Dua mode:

| Env Supabase | Perilaku |
|---|---|
| terisi | Login akun penguji (hanya email di `testing_admins`), data dibaca terpusat |
| kosong | **Mode lokal** tanpa login: hanya menampilkan sesi yang ada di browser penguji + **Impor JSON** dari perangkat responden. Kecualikan/hapus nonaktif karena tidak ada server. |

Mode server berisi:

- **Rekap**: Completion Rate, Time-on-Task (rata-rata ± SD), Skor SUS, dan
  **Error Rate** (salah klik + salah filter), masing-masing dengan ✓/✗ terhadap
  target, plus rincian per task.
- **Tabel sesi**: cari NIM/nama, status per task (benar / salah / menyerah /
  terputus), durasi, SUS, penanda ⚠ mencurigakan (SUS < 50, 0 task benar,
  ≥ 3 menyerah, satu task > 90 s, ≥ 2 interupsi).
- **Kecualikan** (soft delete, alasan wajib, bisa dibuka kembali) — baris hilang
  dari rekap & CSV tetapi tetap tersimpan sebagai audit.
- **Hapus permanen** — khusus salah input berat, wajib mengetik ulang NIM.
- **Ekspor CSV**: data aktif saja, atau termasuk yang dikecualikan. Satu baris
  per task, memuat jawaban, kunci jawaban, snapshot filter, skor SUS, serta
  `error_count`, `error_rate`, `error_events`, dan `chart_clicks`.
- **Detail per responden**: klik ID sesi untuk membuka rincian lengkap, yaitu
  tanggal mulai/selesai, durasi, jumlah task benar, skor SUS, jumlah
  interupsi, dan **error rate** (jumlah salah klik & salah filter beserta
  kejadiannya). Setiap task menampilkan soal, jawaban, kunci jawaban, durasi
  terhadap target 30 s, snapshot filter, serta alasan penilaian dalam bentuk
  yang terbaca (`Kab. Bogor (3201) · 5.284 unit`, bukan JSON). Sepuluh
  pernyataan SUS juga ditampilkan beserta jawabannya. Tersedia tombol
  **Salin detail** (teks siap tempel) dan **Unduh sesi (JSON)**.

## Deploy gratis

**Vercel / Netlify** (disarankan):

| Pengaturan | Nilai |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Env vars | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

Build menghasilkan `dist/index.html`, `dist/testing.html`, `dist/admin.html`, jadi
ketiga halaman langsung tersedia di root domain: `/`, `/testing.html`,
`/admin.html`. Hosting statis lain (GitHub Pages, Cloudflare Pages) juga bisa,
tetapi bila diletakkan di sub-path perlu `base` di `vite.config.ts`.

Sebelum sesi pengujian: buka dashboard sekali agar Supabase tidak dalam keadaan
pause (free tier berhenti setelah ±7 hari idle), dan pastikan tile peta dapat
diakses (butuh internet).

## Keterbatasan

- Satu sumber data (Dinkes Jabar via od_15936); belum ada verifikasi silang
  daftar fasilitas independen.
- Proporsi baris positif ≠ tingkat kelengkapan pelaporan resmi.
- Baseline 2018 tampak kurang lengkap (34 anomali YoY terkonsentrasi 2018→2019).
- RS Bersalin praktis berhenti dilaporkan pasca-2018; growth −100% untuk jenis
  ini mencerminkan data, bukan penutupan RS terverifikasi.
- Jumlah absolut belum memperhitungkan penduduk/kapasitas/akses — dashboard
  bukan alat menyimpulkan kecukupan layanan.
- Bundle > 500 kB (Recharts + Leaflet); code-splitting opsional untuk produksi.

## Verifikasi terhadap kriteria dosen

| Kriteria | Status |
|---|---|
| Dashboard berjalan (`npm run dev`, tanpa error runtime — dicek browser console) | ✅ |
| Semua angka dari CSV (tidak ada hardcode) | ✅ |
| 5 CBQ terjawab (tren, peringkat, growth, komposisi, kualitas) + peta | ✅ |
| KPI memperlakukan NaN dengan kontrak kelengkapan | ✅ |
| Filter global berfungsi lintas komponen | ✅ |
| Tooltip & legend di semua grafik | ✅ |
| Choropleth dengan GeoJSON asli 27 kab/kota (join kode BPS) | ✅ |
| Layout tiga zona (scorecards / analisis utama / rincian) | ✅ |
| Semua visual 2D | ✅ |
| Visual encoding terdokumentasi (halaman Metodologi) | ✅ |
| Mantra Shneiderman berfungsi | ✅ |
| Responsif (grid Tailwind, desktop-first) | ✅ |
| Data tidak lengkap diberi penjelasan (badge + tooltip + alasan N/A) | ✅ |
| Test KPI + modul pengujian (136/136 lulus) | ✅ |

## Tim

Devano Trestanto · Dzaki Fathul 'Alim Cahyo · Dehar Zaidan Dzaki Amirullah ·
Galang Bintang Ramadhan — Supervisor: Dinar Mutiara Kusumo Nugraheni, S.T.,
M.InfoTech.(Comp)., Ph.D. — Universitas Diponegoro.

Sumber data: Dinas Kesehatan Provinsi Jawa Barat via Galura Jabar (od_15936).
