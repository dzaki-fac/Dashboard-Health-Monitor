import { loadRows } from './dataLoader'

/**
 * Peta kode wilayah → nama, untuk menampilkan jawaban kunci seperti
 * `Kab. Bogor (3201)` di panel admin.
 *
 * `loadRows()` membaca CSV ~945 baris; hasilnya di-cache karena panel admin
 * bisa membuka banyak sesi berturut-turut. Gagal membaca data bukan error
 * fatal: panel tetap tampil dengan kode angka saja.
 */
let cache: Map<string, string> | null = null

function byKode(): Map<string, string> {
  if (cache) return cache
  cache = new Map()
  try {
    for (const r of loadRows()) cache.set(String(r.kode_kabupaten_kota), r.nama_kabupaten_kota)
  } catch {
    /* dataset tidak tersedia (mode lokal tanpa file) — cukup kode angka */
  }
  return cache
}

/** `Kab. Bogor (3201)`, atau `3201` bila nama tidak ditemukan. */
export function regionLabel(kode: string | number | undefined): string {
  if (kode === undefined || kode === null || kode === '') return '—'
  const map = byKode()
  const nama = map.get(String(kode))
  return nama ? `${nama} (${kode})` : String(kode)
}

/** nama wilayah saja, tanpa kode */
export function regionName(kode: string | number | undefined): string | null {
  if (kode === undefined || kode === null || kode === '') return null
  return byKode().get(String(kode)) ?? null
}
