import type {
  SubmitFilterSnapshot,
  TaskAnswer,
  TaskGroundTruth,
  TaskGrade,
  TaskId,
} from '../types/testing'
import { TASKS } from './testingTasks'

/** toleransi angka persen dari tampilan dashboard (1 desimal) */
export const PCT_TOLERANCE = 0.2

/** toleransi angka unit (pembulatan tampilan) */
export const UNIT_TOLERANCE = 0.5

/**
 * Parser angka gaya Indonesia: menerima "1.234", "1234", "9,5", "9.46",
 * serta simbol persen dan spasi. Mengembalikan null bila tidak terbaca.
 *
 * Sengaja ketat: teks yang mengandung huruf (mis. "garut", "abc123") ditolak
 * supaya jawaban ngawur tidak lolos sebagai angka.
 */
export function parseNumeric(input: string): number | null {
  const raw = input.replace(/[%\s]/g, '')
  if (raw === '') return null

  // bentuk yang diterima:
  //   1234 · 1.234 · 1.234.567 · 9,5 · 9.46 · 1.234,5 · 1,234.5 · -2,4
  const indo = /^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/
  const plain = /^[-+]?\d+([.,]\d+)?$/
  if (!indo.test(raw) && !plain.test(raw)) return null

  const isIndo = indo.test(raw)
  const normalized = isIndo ? raw.replace(/\./g, '').replace(',', '.') : raw.replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

function close(a: number | undefined, b: number | undefined, tol: number): boolean {
  if (a === undefined || b === undefined) return false
  return Math.abs(a - b) <= tol
}

/**
 * Penilaian satu task. Murni (tanpa state UI) sehingga mudah diuji.
 */
export function gradeTask(
  taskId: TaskId,
  answer: TaskAnswer,
  truth: TaskGroundTruth,
): TaskGrade {
  const task = TASKS.find((t) => t.id === taskId)
  if (!task) return { correct: false, reason: `Task ${taskId} tidak dikenal`, matched: {} }

  const matched: Record<string, boolean> = {}

  switch (taskId) {
    case 'T1':
    case 'T3': {
      matched.wilayah = answer.wilayah !== undefined && answer.wilayah === truth.wilayah
      matched.nilai = close(answer.nilai, truth.nilai, UNIT_TOLERANCE)
      const correct = matched.wilayah && matched.nilai
      return {
        correct,
        matched,
        reason:
          correct
            ? 'wilayah & nilai sesuai'
            : `${matched.wilayah ? '' : 'wilayah salah/tidak diisi'}${!matched.wilayah && !matched.nilai ? '; ' : ''}${matched.nilai ? '' : 'nilai salah/tidak diisi'}`,
      }
    }
    case 'T2': {
      matched.tahun = answer.tahun !== undefined && answer.tahun === truth.tahun
      matched.nilai = close(answer.nilai, truth.nilai, UNIT_TOLERANCE)
      const correct = matched.tahun && matched.nilai
      return {
        correct,
        matched,
        reason: correct ? 'tahun & nilai sesuai' : 'tahun dan/atau nilai tidak sesuai',
      }
    }
    case 'T4': {
      matched.pctA = close(answer.pctA, truth.pctA, PCT_TOLERANCE)
      matched.pctB = close(answer.pctB, truth.pctB, PCT_TOLERANCE)
      const correct = matched.pctA && matched.pctB
      return {
        correct,
        matched,
        reason: correct
          ? 'persentase RS Umum & Puskesmas sesuai'
          : `persentase ${matched.pctA ? '' : 'RS Umum '}${matched.pctB ? '' : 'Puskesmas '}tidak sesuai`,
      }
    }
    case 'T5': {
      matched.pct = close(answer.pct, truth.pct, PCT_TOLERANCE)
      return {
        correct: matched.pct,
        matched,
        reason: matched.pct ? 'persentase sesuai' : 'persentase tidak sesuai',
      }
    }
    case 'T6': {
      matched.jenis = answer.jenis !== undefined && answer.jenis === truth.jenis
      matched.tahun = answer.tahun !== undefined && answer.tahun === truth.tahun
      matched.nilai = close(answer.nilai, truth.nilai, UNIT_TOLERANCE)
      const correct = matched.jenis && matched.tahun && matched.nilai
      const wrong = [
        matched.jenis ? '' : 'jenis fasilitas',
        matched.tahun ? '' : 'tahun',
        matched.nilai ? '' : 'jumlah',
      ].filter(Boolean)
      return {
        correct,
        matched,
        reason: correct ? 'jenis, tahun & jumlah sesuai' : `${wrong.join(', ')} tidak sesuai`,
      }
    }
  }
}

/** apakah filter saat submit memenuhi syarat task */
export function filterMatches(
  taskId: TaskId,
  snapshot: SubmitFilterSnapshot,
): boolean {
  const task = TASKS.find((t) => t.id === taskId)
  const req = task?.requiresFilter
  if (!req) return true
  if (req.tahun !== undefined && snapshot.tahun !== req.tahun) return false
  if (req.jenis !== undefined && snapshot.jenis !== req.jenis) return false
  if (req.kabupaten !== undefined && snapshot.kabupaten !== req.kabupaten) return false
  return true
}

/** apakah jawaban sudah cukup terisi untuk dikirim */
export function isAnswerFilled(taskId: TaskId, answer: TaskAnswer): boolean {
  switch (taskId) {
    case 'T1':
    case 'T3':
      return answer.wilayah !== undefined && answer.nilai !== undefined
    case 'T2':
      return answer.tahun !== undefined && answer.nilai !== undefined
    case 'T4':
      return answer.pctA !== undefined && answer.pctB !== undefined
    case 'T5':
      return answer.pct !== undefined
    case 'T6':
      return (
        answer.jenis !== undefined && answer.tahun !== undefined && answer.nilai !== undefined
      )
  }
}
