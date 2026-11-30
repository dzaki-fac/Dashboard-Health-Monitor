import type { TaskResult } from '../types/testing'

/**
 * Draft sesi pengujian yang sedang berjalan.
 *
 * Disimpan setiap kali state berubah, sehingga refresh / tab tertutup tidak
 * membuang progres responden. Saat halaman dibuka lagi, sesi dilanjutkan pada
 * task yang sama dengan timer kembali ke posisi idle (responden menekan Mulai).
 */
export interface TestingDraft {
  nama: string
  nim: string
  /** ISO waktu sesi dimulai */
  startedAt: string
  /** ISO waktu responden mencentang pernyataan kesediaan (opsional di draft lama) */
  consentAt?: string | null
  /** 0-based */
  taskIndex: number
  results: TaskResult[]
  susAnswers: number[]
  /** 'intro' | 'task' | 'sus' */
  phase: 'intro' | 'task' | 'sus'
  /** true bila timer sedang berjalan saat draft ditulis → refresh = interupsi */
  wasRunning: boolean
  /** jumlah refresh yang memotong task berjalan */
  interruptions: number
  /** ISO waktu draft ditulis — untuk membuang draft yang sudah terlalu lama */
  updatedAt: string
}

const DRAFT_KEY = 'jabar.testing.draft'

/** draft lebih tua dari ini dianggap sesi yang sudah ditinggalkan */
const MAX_AGE_MS = 6 * 60 * 60 * 1000

export function readDraft(): TestingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const d = JSON.parse(raw) as TestingDraft
    if (!d || typeof d.nama !== 'string' || typeof d.nim !== 'string') return null
    if (!Array.isArray(d.results)) return null
    if (Date.now() - new Date(d.updatedAt).getTime() > MAX_AGE_MS) {
      clearDraft()
      return null
    }
    return d
  } catch {
    return null
  }
}

export function writeDraft(d: TestingDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
  } catch {
    /* storage penuh / private mode — abaikan, sesi tetap jalan di memori */
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* abaikan */
  }
}
