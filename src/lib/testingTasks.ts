import type { Row } from '../types'
import { aggregate, qualityMatrix } from './aggregations'
import { CHART_LABEL, chartForTask } from './testingCharts'
import type { TaskGroundTruth, TaskId, TestingTask } from '../types/testing'

/**
 * Daftar task pengujian (6 diagram, satu task per diagram).
 *
 * PENTING: seluruh kunci jawaban dihitung dari dataset saat runtime, sehingga
 * tidak ada angka yang di-hardcode. Ini mengikuti prinsip repo: dashboard
 * menghitung semua KPI dari `healthcare_dashboard_ready.csv`.
 *
 * `label` diambil dari `CHART_LABEL` + nomor task supaya nama diagram di panel
 * soal, tabel admin, dan CSV sama persis dengan judul kartunya.
 */

/** label baku satu task = nama diagramnya, mis. "Peringkat Wilayah" */
function labelFor(id: TaskId): string {
  return CHART_LABEL[chartForTask(id)]
}

export const TASKS: TestingTask[] = [
  {
    taskNo: 1,
    id: 'T1',
    label: labelFor('T1'),
    prompt:
      'Pada peta, wilayah dengan gradasi warna paling pekat memiliki jumlah fasilitas tertinggi. Sebutkan nama wilayah tersebut dan nilainya (dalam unit).',
    kind: 'map+region+number',
    wantsValue: true,
  },
  {
    taskNo: 2,
    id: 'T2',
    label: labelFor('T2'),
    prompt:
      'Perhatikan grafik tren pada periode 2018–2024, lalu sebutkan pada tahun berapa jumlah RS Khusus paling sedikit dan berapa jumlahnya.',
    kind: 'year+number',
    wantsValue: true,
  },
  {
    taskNo: 3,
    id: 'T3',
    label: labelFor('T3'),
    prompt:
      'Pada data tahun 2024, sebutkan wilayah dengan jumlah fasilitas peringkat ke-4 tertinggi beserta nilainya (dalam unit).',
    kind: 'region+number',
    wantsValue: true,
  },
  {
    taskNo: 4,
    id: 'T4',
    label: labelFor('T4'),
    prompt:
      'Set filter tahun 2022, pilih wilayah Kabupaten Garut, dan pastikan jenis fasilitas "Semua jenis". Pada stacked bar (Posyandu dikecualikan dari chart ini), sebutkan persentase RS Umum dan Puskesmas. Desimal boleh pakai koma atau titik.',
    kind: 'twoPercents',
    requiresFilter: { tahun: 2022, jenis: 'SEMUA', kabupaten: '3205' },
  },
  {
    taskNo: 5,
    id: 'T5',
    label: labelFor('T5'),
    prompt:
      'Kembalikan filter ke posisi awal (tombol Reset: tahun 2024, semua jenis, semua wilayah), lalu sebutkan persentase pertumbuhan Puskesmas 2018–2024.',
    kind: 'onePercent',
    requiresFilter: { tahun: 2024, jenis: 'SEMUA', kabupaten: 'SEMUA' },
  },
  {
    taskNo: 6,
    id: 'T6',
    label: labelFor('T6'),
    prompt:
      'Pada heatmap Kualitas Data dengan metrik zero_suspected, sel berwarna paling pekat menandakan jumlah terbanyak. Sebutkan jenis fasilitas, tahun, dan jumlah sel tersebut.',
    kind: 'jenis+year+number',
    wantsValue: true,
  },
]

/** Jumlah task yang wajib diselesaikan */
export const TASK_COUNT = TASKS.length

/** target waktu pengerjaan per task (detik) */
export const TARGET_SEC = 30

function sumBy<T>(items: T[], value: (t: T) => number | null): number {
  let total = 0
  for (const it of items) {
    const v = value(it)
    if (v !== null && Number.isFinite(v)) total += v
  }
  return total
}

/** total per wilayah pada tahun tertentu (mengikuti kontrak agregasi) */
export function totalsByRegion(rows: Row[], tahun: number): Map<number, { kode: number; nama: string; value: number }> {
  const scoped = rows.filter((r) => r.tahun === tahun)
  const byKode = new Map<number, Row[]>()
  for (const r of scoped) {
    const arr = byKode.get(r.kode_kabupaten_kota)
    if (arr) arr.push(r)
    else byKode.set(r.kode_kabupaten_kota, [r])
  }
  const out = new Map<number, { kode: number; nama: string; value: number }>()
  for (const [kode, rs] of byKode) {
    const agg = aggregate(rs)
    if (agg.value === null) continue
    out.set(kode, { kode, nama: rs[0].nama_kabupaten_kota, value: agg.value })
  }
  return out
}

/**
 * Kunci jawaban tiap task. Semua nilai berasal dari perhitungan CSV.
 * `rows` = dataset penuh (tanpa filter UI) agar hasilnya deterministik.
 */
export function computeGroundTruth(rows: Row[]): Record<TaskId, TaskGroundTruth> {
  const totals2024 = [...totalsByRegion(rows, 2024).values()].sort((a, b) => b.value - a.value)
  const highest = totals2024[0]
  const fourth = totals2024[3]

  // T2 — RS Khusus dihitung per tahun; 2019 punya nilai lengkap
  const khususRows = rows.filter((r) => r.jenis_faskes === 'RUMAH SAKIT KHUSUS')
  const perTahun = new Map<number, number>()
  for (const r of khususRows) {
    const v = r.jumlah_faskes_viz
    if (v === null) continue
    perTahun.set(r.tahun, (perTahun.get(r.tahun) ?? 0) + v)
  }
  let minTahun = 0
  let minNilai = Number.POSITIVE_INFINITY
  for (const [tahun, value] of perTahun) {
    if (value < minNilai) {
      minNilai = value
      minTahun = tahun
    }
  }

  // T4 — komposisi Garut 2022 tanpa Posyandu
  const garut2022 = rows.filter(
    (r) => r.tahun === 2022 && r.kode_kabupaten_kota === 3205 && r.jenis_faskes !== 'POSYANDU',
  )
  const available = sumBy(garut2022, (r) => r.jumlah_faskes_viz)
  const suspected = garut2022.filter((r) => r.status_verifikasi === 'zero_suspected').length
  const denominator = available + suspected
  const rsUmum = sumBy(
    garut2022.filter((r) => r.jenis_faskes === 'RUMAH SAKIT UMUM'),
    (r) => r.jumlah_faskes_viz,
  )
  const puskesmas = sumBy(
    garut2022.filter((r) => r.jenis_faskes === 'PUSKESMAS'),
    (r) => r.jumlah_faskes_viz,
  )
  const pctA = denominator > 0 ? (rsUmum / denominator) * 100 : 0
  const pctB = denominator > 0 ? (puskesmas / denominator) * 100 : 0

  // T5 — pertumbuhan Puskesmas 2018→2024
  const puskesmasTahun = new Map<number, number>()
  for (const r of rows.filter((r) => r.jenis_faskes === 'PUSKESMAS')) {
    const v = r.jumlah_faskes_viz
    if (v === null) continue
    puskesmasTahun.set(r.tahun, (puskesmasTahun.get(r.tahun) ?? 0) + v)
  }
  const n2018 = puskesmasTahun.get(2018)
  const n2024 = puskesmasTahun.get(2024)
  const pct =
    n2018 && n2024 !== undefined && n2018 > 0 ? ((n2024 - n2018) / n2018) * 100 : 0

  // T6 — sel heatmap kualitas (jenis × tahun) dengan zero_suspected terbanyak
  const peak = zeroSuspectedPeak(rows)

  return {
    T1: { wilayah: String(highest.kode), nilai: highest.value },
    T2: { tahun: minTahun, nilai: minNilai },
    T3: { wilayah: String(fourth.kode), nilai: fourth.value },
    T4: { pctA, pctB },
    T5: { pct },
    T6: { jenis: peak.jenis, tahun: peak.tahun, nilai: peak.count },
  }
}

/**
 * Sel heatmap Kualitas Data (jenis faskes × tahun) dengan zero_suspected
 * terbanyak. Membaca heatmap dari `qualityMatrix`, jadi kunci jawaban selalu
 * sama dengan yang digambar dashboard.
 *
 * Seri dipecah dengan urutan jenis lalu tahun, sehingga hasilnya deterministik
 * bila ada dua sel bernilai sama.
 */
export function zeroSuspectedPeak(rows: Row[]): {
  jenis: string
  tahun: number
  count: number
} {
  let best = { jenis: '', tahun: 0, count: -1 }
  for (const { jenis, cells } of qualityMatrix(rows)) {
    for (const c of cells) {
      if (c.zeroSuspected > best.count) {
        best = { jenis, tahun: c.tahun, count: c.zeroSuspected }
      }
    }
  }
  return best
}

/** label wilayah siap-pakai untuk dropdown */
export function regionOptions(rows: Row[]): { value: string; label: string; nilai2024: number | null }[] {
  const seen = new Map<number, string>()
  for (const r of rows) seen.set(r.kode_kabupaten_kota, r.nama_kabupaten_kota)
  const totals = totalsByRegion(rows, 2024)
  return [...seen.entries()]
    .map(([kode, nama]) => ({
      value: String(kode),
      label: nama,
      nilai2024: totals.get(kode)?.value ?? null,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

/** opsi tahun (terbesar → terkecil) */
export function yearOptions(rows: Row[]): number[] {
  return [...new Set(rows.map((r) => r.tahun))].sort((a, b) => b - a)
}

/** wilayah yang namanya kembar antara Kabupaten dan Kota (mis. Sukabumi) */
export function ambiguousRegions(rows: Row[]): Set<number> {
  const byBaseName = new Map<string, number[]>()
  const seen = new Map<number, string>()
  for (const r of rows) seen.set(r.kode_kabupaten_kota, r.nama_kabupaten_kota)
  for (const [kode, nama] of seen) {
    const base = nama.replace(/^(KABUPATEN|KOTA)\s+/i, '').trim()
    const arr = byBaseName.get(base)
    if (arr) arr.push(kode)
    else byBaseName.set(base, [kode])
  }
  const out = new Set<number>()
  for (const codes of byBaseName.values()) {
    if (codes.length > 1) for (const c of codes) out.add(c)
  }
  return out
}
