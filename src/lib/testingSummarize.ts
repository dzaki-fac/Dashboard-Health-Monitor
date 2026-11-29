import type { TaskResult, TestingSession } from '../types/testing'
import { sessionErrorStats } from './testingErrors'
import { TARGET_SEC, TASK_COUNT, TASKS } from './testingTasks'

export interface TaskSummary {
  taskId: string
  label: string
  n: number
  successRate: number | null
  meanDuration: number | null
  sdDuration: number | null
  gaveUpRate: number | null
  meanError: number | null
  /** persentase salah klik + salah filter pada task ini (null bila tanpa data) */
  errorRate: number | null
}

export interface OverallSummary {
  n: number
  completionRate: number | null
  meanDuration: number | null
  sdDuration: number | null
  meanSus: number | null
  meanError: number | null
  /** error rate sesi (klik salah + salah filter) dalam persen */
  errorRate: number | null
  /** status lulus terhadap target praktikum */
  pass: {
    completion: boolean
    duration: boolean
    sus: boolean
  }
  perTask: TaskSummary[]
}

/** rata-rata & simpangan baku sampel */
export function meanSd(values: number[]): { mean: number | null; sd: number | null } {
  if (values.length === 0) return { mean: null, sd: null }
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  if (values.length === 1) return { mean, sd: 0 }
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1)
  return { mean, sd: Math.sqrt(variance) }
}

/** hanya baris aktif (tidak dikecualikan) */
export function activeSessions(sessions: TestingSession[]): TestingSession[] {
  return sessions.filter((s) => !s.excludedAt)
}

function flattenTasks(sessions: TestingSession[]): TaskResult[] {
  return sessions.flatMap((s) => s.tasks)
}

/**
 * Durasi yang layak dirata-ratakan.
 *
 * Task `interrupted` (halaman di-refresh saat timer berjalan) tercatat 0 detik
 * karena timer-nya memang tidak sempat berhenti. Memasukkannya ke rata-rata
 * membuat time-on-task terlihat lebih cepat dari kenyataan — jadi hanya task
 * yang benar-benar diukur yang dihitung.
 */
function measurableDurations(tasks: TaskResult[]): number[] {
  return tasks.filter((t) => !t.interrupted).map((t) => t.durationSec)
}

/**
 * Ringkasan metrik ISO 9241-11 untuk sekumpulan sesi aktif.
 * Semua nilai null bila n = 0 (tidak ada pembagian nol).
 */
export function summarize(sessions: TestingSession[]): OverallSummary {
  const active = activeSessions(sessions)
  const tasks = flattenTasks(active)

  const completionRate =
    tasks.length === 0 ? null : tasks.filter((t) => t.isSuccess).length / tasks.length
  const durations = measurableDurations(tasks)
  const { mean: meanDuration, sd: sdDuration } = meanSd(durations)
  const susValues = active.map((s) => s.susScore)
  const { mean: meanSus } = meanSd(susValues)
  const errorValues = tasks
    .map((t) => t.errorCount)
    .filter((v): v is number => v !== null && Number.isFinite(v))
  const { mean: meanError } = meanSd(errorValues)

  const perTask: TaskSummary[] = Array.from({ length: TASK_COUNT }, (_, i) => {
    const taskNo = i + 1
    const subset = tasks.filter((t) => t.taskNo === taskNo)
    const durationsTask = measurableDurations(subset)
    const { mean, sd } = meanSd(durationsTask)
    const errorsTask = subset
      .map((t) => t.errorCount)
      .filter((v): v is number => v !== null && Number.isFinite(v))
    // penyebut per task: klik diagram + jumlah submit task ini
    const clicks = subset.reduce((acc, t) => acc + (t.chartClicks ?? 0), 0)
    const submits = subset.filter((t) => !t.interrupted).length
    const errorTotal = errorsTask.reduce((acc, v) => acc + v, 0)
    const denominator = clicks + submits
    const hasClickData = subset.some((t) => typeof t.chartClicks === 'number')
    return {
      taskId: subset[0]?.taskId ?? `T${taskNo}`,
      // nama diagram dari `TASKS`, jadi sama dengan judul kartu & label task
      label: `Task ${taskNo} · ${TASKS[taskNo - 1]?.label ?? '—'}`,
      n: subset.length,
      successRate:
        subset.length === 0 ? null : subset.filter((t) => t.isSuccess).length / subset.length,
      meanDuration: mean,
      sdDuration: sd,
      gaveUpRate:
        subset.length === 0 ? null : subset.filter((t) => t.gaveUp).length / subset.length,
      meanError: errorsTask.length === 0 ? null : meanSd(errorsTask).mean,
      errorRate: hasClickData && denominator > 0 ? (errorTotal / denominator) * 100 : null,
    }
  })

  return {
    n: active.length,
    completionRate,
    meanDuration,
    sdDuration,
    meanSus,
    meanError,
    errorRate: sessionErrorStats(active).rate,
    pass: {
      completion: completionRate !== null && completionRate >= 0.9,
      duration: meanDuration !== null && meanDuration <= TARGET_SEC,
      sus: meanSus !== null && meanSus >= 75,
    },
    perTask,
  }
}
