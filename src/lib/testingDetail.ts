import type { TaskAnswer, TaskGroundTruth, TaskId, TaskResult, TestingSession } from '../types/testing'
import { regionLabel } from './regionLookup'
import { SUS_ITEMS } from './sus'
import { TASKS, TARGET_SEC } from './testingTasks'
import { sessionErrorStats } from './testingErrors'
import { CONSENT_TEXT } from './testingConsent'
import { JENIS_LABEL } from '../types'

/** angka gaya Indonesia: 5.284 · 9,46 */
export function num(value: number | undefined, digits = 2): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—'
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  })
}

function pct(value: number | undefined): string {
  if (value === undefined || value === null) return '—'
  return `${num(value)}%`
}

/**
 * Jawaban/kunci dalam bentuk yang bisa dibaca manusia, bukan JSON mentah.
 * `—` berarti bagian itu memang tidak ditanyakan atau tidak diisi.
 */
export function formatTaskValues(taskId: TaskId, a: TaskAnswer | TaskGroundTruth): string {
  switch (taskId) {
    case 'T1':
    case 'T3': {
      const parts = [regionLabel(a.wilayah)]
      if (a.nilai !== undefined) parts.push(`${num(a.nilai)} unit`)
      return parts.join(' · ')
    }
    case 'T2': {
      const parts = [a.tahun === undefined ? '—' : String(a.tahun)]
      if (a.nilai !== undefined) parts.push(`${num(a.nilai)} unit`)
      return parts.join(' · ')
    }
    case 'T4':
      return `RS Umum ${pct(a.pctA)} · Puskesmas ${pct(a.pctB)}`
    case 'T5':
      return pct(a.pct)
    case 'T6': {
      const parts = [a.jenis ? (JENIS_LABEL[a.jenis] ?? a.jenis) : '—']
      parts.push(a.tahun === undefined ? '—' : String(a.tahun))
      parts.push(a.nilai === undefined ? '—' : `${num(a.nilai)} sel`)
      return parts.join(' · ')
    }
  }
}

/** label singkat status satu task */
export function taskStatus(t: TaskResult): {
  text: string
  tone: 'benar' | 'salah' | 'menyerah' | 'terputus'
} {
  if (t.interrupted) return { text: 'terputus', tone: 'terputus' }
  if (t.gaveUp) return { text: 'menyerah', tone: 'menyerah' }
  if (t.isSuccess) return { text: 'benar', tone: 'benar' }
  return { text: 'salah', tone: 'salah' }
}

export function taskLabel(taskId: TaskId): string {
  return TASKS.find((t) => t.id === taskId)?.label ?? taskId
}

export function taskPrompt(taskId: TaskId): string {
  return TASKS.find((t) => t.id === taskId)?.prompt ?? ''
}

export interface TaskDetail {
  taskNo: number
  taskId: TaskId
  label: string
  prompt: string
  status: ReturnType<typeof taskStatus>
  answer: string
  truth: string
  durationSec: number
  withinTarget: boolean
  reason: string | null
  filter: string | null
  /** salah klik diagram + salah filter pada task ini (null = sesi lama) */
  errorCount: number | null
  /** rincian kejadian, mis. "soal meminta Tren (line chart), yang diklik Komposisi (stacked bar)" */
  errorDetail: string[]
  chartClicks: number | null
}

/** rincian per task, siap dirender maupun disalin sebagai teks */
export function sessionTaskDetails(s: TestingSession): TaskDetail[] {
  return s.tasks.map((t) => {
    const f = t.filterSnapshot
    return {
      taskNo: t.taskNo,
      taskId: t.taskId,
      label: taskLabel(t.taskId),
      prompt: taskPrompt(t.taskId),
      status: taskStatus(t),
      answer: formatTaskValues(t.taskId, t.answer),
      truth: formatTaskValues(t.taskId, t.groundTruth),
      durationSec: t.durationSec,
      withinTarget: t.withinTarget,
      reason: t.grade?.reason ?? null,
      filter: f
        ? `tahun ${f.tahun} · jenis ${f.jenis === 'SEMUA' ? 'semua' : f.jenis} · ${
            f.kabupaten === 'SEMUA' ? 'semua wilayah' : regionLabel(f.kabupaten)
          }`
        : null,
      errorCount: t.errorCount,
      errorDetail: (t.errorEvents ?? []).map((e) => e.detail ?? e.kind),
      chartClicks: typeof t.chartClicks === 'number' ? t.chartClicks : null,
    }
  })
}

export function susDetail(s: TestingSession): { no: number; item: string; answer: number }[] {
  return SUS_ITEMS.map((item, i) => ({ no: i + 1, item, answer: s.susAnswers[i] ?? 0 }))
}

/** tanggal + jam gaya Indonesia, aman untuk waktu kosong/rusak */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** durasi sesi dalam detik → `12 m 34 s` */
export function formatSpan(startIso: string, endIso: string): string {
  const a = new Date(startIso).getTime()
  const b = new Date(endIso).getTime()
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return '—'
  const total = Math.round((b - a) / 1000)
  const m = Math.floor(total / 60)
  return m > 0 ? `${m} m ${total % 60} s` : `${total} s`
}

/**
 * Seluruh isi satu sesi sebagai teks siap tempel ke laporan/WhatsApp.
 * Dipakai tombol "Salin detail" di panel admin.
 */
export function sessionDetailText(s: TestingSession): string {
  const lines: string[] = []
  lines.push(`SESI ${s.id}`)
  lines.push(`Nama        : ${s.respondentNama}`)
  lines.push(`NIM         : ${s.respondentNim}`)
  lines.push(`Mulai       : ${formatDateTime(s.startedAt)}`)
  lines.push(`Selesai     : ${formatDateTime(s.completedAt)}`)
  lines.push(`Durasi      : ${formatSpan(s.startedAt, s.completedAt)}`)
  lines.push(
    `Persetujuan : ${
      s.consentAt
        ? `SETUJU · dicentang ${formatDateTime(s.consentAt)} (${s.consentVersion ?? 'v?'})`
        : 'tidak tercatat'
    }`,
  )
  if (s.consentAt) lines.push(`Pernyataan  : "${CONSENT_TEXT}"`)
  lines.push(
    `Task benar  : ${s.tasks.filter((t) => t.isSuccess).length}/${s.tasks.length}` +
      ` · Completion ${num(s.completionRate * 100, 1)}%`,
  )
  lines.push(`Skor SUS    : ${num(s.susScore, 1)} (target ≥ 75)`)
  lines.push(`Interupsi   : ${s.interruptions}`)
  const errStats = sessionErrorStats([s])
  if (errStats.hasData) {
    lines.push(
      `Error       : ${errStats.errors} (salah klik ${errStats.byKind.chart}, salah filter ${errStats.byKind.filter}) dari ${errStats.clicks ?? 0} klik diagram`,
    )
  }
  if (s.excludedAt) lines.push(`Dikecualikan: ${s.excludedReason ?? 'tanpa alasan'}`)
  lines.push('')

  for (const t of sessionTaskDetails(s)) {
    lines.push(`--- Task ${t.taskNo} · ${t.label} (${t.status.text}) ---`)
    lines.push(`Soal     : ${t.prompt}`)
    lines.push(`Jawaban  : ${t.answer}`)
    lines.push(`Kunci    : ${t.truth}`)
    lines.push(
      `Durasi   : ${num(t.durationSec, 1)} s (target ≤ ${TARGET_SEC} s, ${
        t.withinTarget ? 'terpenuhi' : 'terlewati'
      })`,
    )
    if (t.chartClicks !== null) lines.push(`Klik     : ${t.chartClicks} kartu diagram`)
    if (t.errorCount !== null && t.errorCount > 0) {
      lines.push(`Error    : ${t.errorCount}`)
      for (const d of t.errorDetail) lines.push(`           · ${d}`)
    }
    if (t.filter) lines.push(`Filter   : ${t.filter}`)
    if (t.reason) lines.push(`Catatan  : ${t.reason}`)
    lines.push('')
  }

  lines.push('--- SUS (skala 1 sampai 5) ---')
  for (const r of susDetail(s)) lines.push(`${r.no}. [${r.answer}] ${r.item}`)
  lines.push('')
  lines.push(`User agent  : ${s.userAgent}`)
  return lines.join('\n')
}
