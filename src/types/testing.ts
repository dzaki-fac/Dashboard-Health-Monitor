/** Tipe data modul pengujian kinerja (Tugas 2 / Munzner Level 4). */

/**
 * Satu task pengujian. `groundTruth` dihitung dari CSV saat runtime
 * (lihat `lib/testingTasks.ts`), bukan konstanta hardcode.
 */
export interface TestingTask {
  /** nomor task 1..5, tampil di UI */
  taskNo: number
  /** id unik internal */
  id: TaskId
  /** label diagram yang dipakai, mis. "Diagram 1 — Peta Sebaran" */
  label: string
  /** teks soal yang dibaca responden */
  prompt: string
  /** widget jawaban yang dirender */
  kind: 'map+region+number' | 'year+number' | 'region+number' | 'twoPercents' | 'onePercent'
  /** syarat filter yang harus aktif saat submit (opsional) */
  requiresFilter?: {
    tahun?: number
    jenis?: string
    kabupaten?: string
  }
  /** nilai unit yang ditanyakan (untuk dropdown) */
  wantsValue?: boolean
}

export type TaskId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5'

export interface TaskAnswer {
  wilayah?: string
  tahun?: number
  nilai?: number
  pctA?: number
  pctB?: number
  pct?: number
}

export interface TaskGroundTruth {
  wilayah?: string
  tahun?: number
  nilai?: number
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
  /** DITUNDA: mekanisme error_count belum diputuskan (selalu null) */
  errorCount: number | null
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
