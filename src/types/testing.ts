/** Tipe data modul pengujian kinerja (Tugas 2 / Munzner Level 4). */

/**
 * Satu task pengujian. `groundTruth` dihitung dari CSV saat runtime
 * (lihat `lib/testingTasks.ts`), bukan konstanta hardcode.
 */
export interface TestingTask {
  /** nomor task 1..6, tampil di UI */
  taskNo: number
  /** id unik internal */
  id: TaskId
  /** nama diagram untuk task ini, mis. "Persebaran Wilayah" */
  label: string
  /** teks soal yang dibaca responden */
  prompt: string
  /** widget jawaban yang dirender */
  kind:
    | 'map+region+number'
    | 'year+number'
    | 'region+number'
    | 'twoPercents'
    | 'onePercent'
    | 'jenis+year+number'
  /** syarat filter yang harus aktif saat submit (opsional) */
  requiresFilter?: {
    tahun?: number
    jenis?: string
    kabupaten?: string
  }
  /** nilai unit yang ditanyakan (untuk dropdown) */
  wantsValue?: boolean
}

export type TaskId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6'

export interface TaskAnswer {
  wilayah?: string
  tahun?: number
  nilai?: number
  /** jenis_faskes untuk T6 */
  jenis?: string
  pctA?: number
  pctB?: number
  pct?: number
}

export interface TaskGroundTruth {
  wilayah?: string
  tahun?: number
  nilai?: number
  jenis?: string
  pctA?: number
  pctB?: number
  pct?: number
}

/** hasil penilaian satu task */
export interface TaskGrade {
  correct: boolean
  reason: string
  /** bagian yang benar/salah, untuk admin */
  matched: Record<string, boolean>
}

/** satu kejadian salah klik / salah filter (audit, bukan skor) */
export interface TaskError {
  kind: 'chart' | 'filter'
  /** jenis salah klik: id diagram yang ditekan padahal tidak sesuai soal */
  chart?: string
  /** untuk kind 'filter': ringkasan filter yang dipasang vs yang diminta */
  detail?: string
  at: string
}

/** satu task dalam satu sesi */
export interface TaskResult {
  taskNo: number
  taskId: TaskId
  answer: TaskAnswer
  groundTruth: TaskGroundTruth
  durationSec: number
  withinTarget: boolean
  isSuccess: boolean
  gaveUp: boolean
  /**
   * jumlah salah klik diagram + salah filter pada task ini (0 = tanpa kesalahan).
   * Sesi lama menyimpan `null` karena mekanismenya dulu ditunda.
   */
  errorCount: number | null
  /** rincian kejadian di atas, untuk panel admin */
  errorEvents?: TaskError[]
  /** jumlah klik pada kartu diagram saat timer berjalan (penyebut error rate) */
  chartClicks?: number
  grade?: TaskGrade
  filterSnapshot?: SubmitFilterSnapshot
  interrupted?: boolean
}

/** snapshot filter global saat jawaban dikirim */
export interface SubmitFilterSnapshot {
  tahun: number
  jenis: string
  kabupaten: string
}

export type SusAnswers = [number, number, number, number, number, number, number, number, number, number]

export interface TestingSession {
  /** id klien: sp_<epoch>_<rand> */
  id: string
  respondentNama: string
  respondentNim: string
  startedAt: string
  completedAt: string
  /**
   * Waktu responden mencentang pernyataan kesediaan (ISO).
   * `null`/tidak ada = sesi sebelum fitur persetujuan ditambahkan.
   */
  consentAt?: string | null
  /** versi kalimat persetujuan, mis. `v1` atau `v1-backfill` */
  consentVersion?: string | null
  tasks: TaskResult[]
  susAnswers: SusAnswers
  susScore: number
  completionRate: number
  meanDuration: number
  appVersion: string
  userAgent: string
  /** berapa kali responden refresh / menutup tab di tengah task */
  interruptions: number
  /** soft delete (fase admin) */
  excludedAt?: string | null
  excludedReason?: string | null
  excludedBy?: string | null
}
