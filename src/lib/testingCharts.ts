import type { TaskId } from '../types/testing'

/**
 * Metadata kartu diagram di halaman pengujian.
 *
 * File ini adalah daun (tidak mengimpor modul pengujian lain) supaya bisa
 * dipakai bersama `testingTasks.ts` dan `testingErrors.ts` tanpa import
 * melingkar. Semua nama diagram — judul kartu, label task, tabel admin, CSV,
 * dan pesan salah klik — diambil dari `CHART_LABEL` di sini, jadi satu grafik
 * hanya punya satu nama.
 */
export type ChartId = 'peta' | 'tren' | 'peringkat' | 'komposisi' | 'pertumbuhan' | 'heatmap'

/**
 * Nama baku tiap diagram. Tahun sengaja tidak disimpan di sini: judul kartu
 * menambahkan tahun filter yang sedang aktif, sedangkan label task memakai
 * tahun tetap sesuai soal.
 */
export const CHART_LABEL: Record<ChartId, string> = {
  peta: 'Persebaran Wilayah',
  tren: 'Tren Fasilitas 2018–2024',
  peringkat: 'Peringkat Wilayah',
  pertumbuhan: 'Pertumbuhan 2018–2024',
  komposisi: 'Komposisi Jenis per Wilayah',
  heatmap: 'Kualitas Data',
}

/** urutan kartu di halaman pengujian, mengikuti susunan dashboard utama */
export const CHART_ORDER: ChartId[] = [
  'tren',
  'peta',
  'peringkat',
  'pertumbuhan',
  'komposisi',
  'heatmap',
]

/** diagram yang dipakai tiap task (kebalikan `chartForTask`) */
export const CHART_TASK: Record<ChartId, TaskId> = {
  peta: 'T1',
  tren: 'T2',
  peringkat: 'T3',
  komposisi: 'T4',
  pertumbuhan: 'T5',
  heatmap: 'T6',
}

/** diagram yang seharusnya dipakai untuk menyelesaikan task */
export function chartForTask(taskId: TaskId): ChartId {
  const found = CHART_ORDER.find((id) => CHART_TASK[id] === taskId)
  if (found) return found
  // `CHART_TASK` mencakup keenam task; baris ini hanya jaring pengaman tipe.
  return 'peta'
}
