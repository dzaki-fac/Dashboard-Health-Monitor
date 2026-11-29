import type { SubmitFilterSnapshot, TaskError, TaskId, TestingSession } from '../types/testing'
import { JENIS_LABEL } from '../types'
import { TASKS } from './testingTasks'
import { regionLabel } from './regionLookup'

/**
 * Id kartu diagram di halaman pengujian. Dipakai untuk mencatat salah klik:
 * mis. soal meminta diagram tren (line chart) tetapi responden menekan kartu
 * stacked bar.
 */
export type ChartId = 'peta' | 'tren' | 'peringkat' | 'komposisi' | 'pertumbuhan' | 'heatmap'

export const CHART_LABEL: Record<ChartId, string> = {
  peta: 'Peta Sebaran',
  tren: 'Tren Fasilitas (line chart)',
  peringkat: 'Peringkat Wilayah',
  komposisi: 'Komposisi Jenis (stacked bar)',
  pertumbuhan: 'Pertumbuhan 2018–2024',
  heatmap: 'Heatmap Kualitas Data',
}

/** diagram yang seharusnya dipakai untuk menyelesaikan task */
export function expectedChartForTask(taskId: TaskId): ChartId {
  switch (taskId) {
    case 'T1':
      return 'peta'
    case 'T2':
      return 'tren'
    case 'T3':
      return 'peringkat'
    case 'T4':
      return 'komposisi'
    case 'T5':
      return 'pertumbuhan'
    case 'T6':
      return 'heatmap'
  }
}

/** klasifikasi satu klik: benar (sesuai soal) atau salah (diagram lain) */
export function classifyClick(taskId: TaskId, clicked: ChartId): 'correct' | 'wrong' {
  return expectedChartForTask(taskId) === clicked ? 'correct' : 'wrong'
}

/** kejadian salah klik siap disimpan di `TaskResult.errorEvents` */
export function chartError(taskId: TaskId, clicked: ChartId): TaskError {
  const expected = expectedChartForTask(taskId)
  return {
    kind: 'chart',
    chart: clicked,
    detail: `soal meminta ${CHART_LABEL[expected]}, yang diklik ${CHART_LABEL[clicked]}`,
    at: new Date().toISOString(),
  }
}

/** kejadian salah filter saat submit */
export function filterError(detail: string): TaskError {
  return { kind: 'filter', detail, at: new Date().toISOString() }
}

/** snapshot filter dalam bahasa manusia, mis. `tahun 2022 · jenis semua · Kab. Garut (3205)` */
export function describeSnapshot(s: SubmitFilterSnapshot): string {
  const jenis = s.jenis === 'SEMUA' ? 'semua jenis' : (JENIS_LABEL[s.jenis] ?? s.jenis)
  const wilayah = s.kabupaten === 'SEMUA' ? 'semua wilayah' : regionLabel(s.kabupaten)
  return `tahun ${s.tahun} · ${jenis} · ${wilayah}`
}

/** filter yang diminta soal, untuk pesan kesalahan */
export function describeRequiredFilter(taskId: TaskId): string {
  const req = TASKS.find((t) => t.id === taskId)?.requiresFilter
  if (!req) return 'tanpa syarat filter'
  return describeSnapshot({
    tahun: req.tahun ?? 0,
    jenis: req.jenis ?? 'SEMUA',
    kabupaten: req.kabupaten ?? 'SEMUA',
  })
}

/** jumlah kejadian error pada satu daftar (undefined/null → 0) */
export function countErrors(events: TaskError[] | undefined): number {
  return events?.length ?? 0
}

export interface ErrorStats {
  /** total klik kartu diagram (penyebut), null bila tidak ada data */
  clicks: number | null
  /** total kejadian salah klik + salah filter */
  errors: number
  /** error / (klik + submit berfilter) × 100; null bila penyebut 0 */
  rate: number | null
  /** rincian per jenis kesalahan, untuk panel admin */
  byKind: { chart: number; filter: number }
  /** sesi lama (sebelum pencatatan aktif) tidak punya data klik */
  hasData: boolean
}

/**
 * Rekap error untuk sekumpulan sesi.
 *
 * Penyebut = klik diagram + jumlah submit (satu submit selalu berpeluang salah
 * filter). Dengan begitu sesi yang hanya menyerah tanpa pernah mengklik
 * diagram tidak menghasilkan rate 0% yang menyesatkan.
 */
export function sessionErrorStats(sessions: TestingSession[]): ErrorStats {
  let clicks = 0
  let submits = 0
  let chart = 0
  let filter = 0
  let hasData = false

  for (const s of sessions) {
    for (const t of s.tasks) {
      if (typeof t.chartClicks === 'number') {
        hasData = true
        clicks += t.chartClicks
      }
      for (const e of t.errorEvents ?? []) {
        hasData = true
        if (e.kind === 'chart') chart++
        else filter++
      }
      if (!t.interrupted) submits++
    }
  }

  const denominator = clicks + submits
  return {
    clicks: hasData ? clicks : null,
    errors: chart + filter,
    // tanpa data klik sama sekali, 0% akan menyesatkan; laporkan N/A
    rate: hasData && denominator > 0 ? ((chart + filter) / denominator) * 100 : null,
    byKind: { chart, filter },
    hasData,
  }
}

/** error per task pada satu sesi, untuk tabel rekap */
export function sessionErrorPerTask(s: TestingSession): {
  taskNo: number
  taskId: TaskId
  errors: number
  clicks: number | null
}[] {
  return s.tasks.map((t) => ({
    taskNo: t.taskNo,
    taskId: t.taskId,
    // `errorEvents` lebih rinci; sesi lama hanya punya `errorCount`
    errors: t.errorEvents ? countErrors(t.errorEvents) : (t.errorCount ?? 0),
    clicks: typeof t.chartClicks === 'number' ? t.chartClicks : null,
  }))
}
