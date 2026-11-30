import type { TestingSession } from '../types/testing'
import { CONSENT_TEXT } from './testingConsent'
import { TASKS } from './testingTasks'

/** urutan kolom CSV — dipakai juga oleh test */
export const CSV_HEADER = [
  'session_id',
  'created_at',
  'respondent_nama',
  'respondent_nim',
  'task_no',
  'task_label',
  'duration_sec',
  'target_sec',
  'within_target',
  'is_success',
  'gave_up',
  'interrupted',
  'answer',
  'ground_truth',
  'error_count',
  'error_rate',
  'error_events',
  'chart_clicks',
  'filter_snapshot',
  'sus_score',
  'interruptions',
  'sus_q1',
  'sus_q2',
  'sus_q3',
  'sus_q4',
  'sus_q5',
  'sus_q6',
  'sus_q7',
  'sus_q8',
  'sus_q9',
  'sus_q10',
  'excluded',
  'excluded_reason',
  'consent',
  'consent_at',
  'consent_version',
  'consent_text',
] as const

/** escape sel CSV: kutip bila mengandung pemisah/kutip/baris baru */
export function escapeCsv(value: unknown): string {
  if (value === null || value === undefined) return ''
  const s = typeof value === 'string' ? value : JSON.stringify(value)
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

function answerText(a: Record<string, unknown>): string {
  const parts: string[] = []
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === '') continue
    parts.push(`${k}: ${String(v).replace('.', ',')}`)
  }
  return parts.join(' | ')
}

/**
 * Error rate satu task dalam persen (satu desimal), kosong bila penyebutnya nol
 * atau task berasal dari sesi lama yang belum mencatat klik sama sekali.
 */
function errorRateCell(t: TestingSession['tasks'][number]): string {
  if (t.chartClicks === undefined && t.errorCount === null) return ''
  const denominator = (t.chartClicks ?? 0) + (t.interrupted ? 0 : 1)
  if (denominator <= 0) return ''
  return (((t.errorCount ?? 0) / denominator) * 100).toFixed(1)
}

/**
 * CSV panjang (1 baris per task). SUS diduplikasi per baris agar pivot table
 * di Excel mudah dibuat (sesuai revisi dashboard Sebelumnya).
 */
export function sessionsToCsv(
  sessions: TestingSession[],
  { includeExcluded = false } = {},
): string {
  const rows: string[] = [CSV_HEADER.join(',')]

  for (const s of sessions) {
    if (s.excludedAt && !includeExcluded) continue
    for (const t of s.tasks) {
      const task = TASKS.find((x) => x.id === t.taskId)
      rows.push(
        [
          s.id,
          s.startedAt,
          s.respondentNama,
          s.respondentNim,
          t.taskNo,
          task?.label ?? t.taskId,
          t.durationSec.toFixed(1),
          '30',
          t.withinTarget ? '1' : '0',
          t.isSuccess ? '1' : '0',
          t.gaveUp ? '1' : '0',
          t.interrupted ? '1' : '0',
          answerText(t.answer as Record<string, unknown>),
          answerText(t.groundTruth as Record<string, unknown>),
          t.errorCount === null ? '' : String(t.errorCount),
          // error rate per task: kesalahan / (klik + submit task ini); kosong bila
          // sesi lama tanpa data klik atau penyebutnya nol
          errorRateCell(t),
          (t.errorEvents ?? []).map((e) => e.detail ?? e.kind).join(' ; '),
          t.chartClicks === undefined ? '' : String(t.chartClicks),
          answerText((t.filterSnapshot ?? {}) as Record<string, unknown>),
          s.susScore.toFixed(1),
          String(s.interruptions ?? 0),
          ...s.susAnswers.map((n) => String(n)),
          s.excludedAt ? '1' : '0',
          s.excludedReason ?? '',
          s.consentAt ? '1' : '0',
          s.consentAt ?? '',
          s.consentVersion ?? '',
          s.consentAt ? CONSENT_TEXT : '',
        ]
          .map(escapeCsv)
          .join(','),
      )
    }
  }
  return rows.join('\r\n')
}

/** unduh CSV via Blob (tanpa server) */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/* ------------------------- serah-terima JSON ------------------------- */

/**
 * Ekspor sesi sebagai JSON.
 *
 * Dipakai saat modul berjalan **tanpa Supabase**: responden mengunduh berkas
 * ini di layar penutup, lalu penguji mengimpornya di `/admin.html`. CSV tetap
 * jadi format analisis; JSON dipakai karena bisa dibaca kembali tanpa
 * kehilangan struktur (CSV sudah diratakan per task).
 */
export function sessionsToJson(sessions: TestingSession[]): string {
  return JSON.stringify({ kind: 'jabar-testing', version: 1, sessions }, null, 2)
}

function isSessionLike(value: unknown): value is TestingSession {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<TestingSession>
  return (
    typeof s.id === 'string' &&
    typeof s.respondentNama === 'string' &&
    typeof s.respondentNim === 'string' &&
    typeof s.susScore === 'number' &&
    Array.isArray(s.tasks) &&
    s.tasks.length > 0 &&
    Array.isArray(s.susAnswers) &&
    s.susAnswers.length === 10
  )
}

/** Baca berkas JSON hasil ekspor; melempar galat dengan pesan yang jelas. */
export function parseSessionsJson(text: string): TestingSession[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Berkas bukan JSON yang valid.')
  }
  const raw =
    typeof parsed === 'object' && parsed !== null && 'sessions' in parsed
      ? (parsed as { sessions: unknown }).sessions
      : parsed
  if (!Array.isArray(raw)) throw new Error('Struktur berkas tidak dikenali (tidak ada daftar sesi).')
  const sessions = raw.filter(isSessionLike)
  if (sessions.length === 0) throw new Error('Tidak ada sesi yang bisa dibaca dari berkas ini.')
  return sessions
}

/** unduh berkas teks generik (JSON) */
export function downloadText(
  filename: string,
  text: string,
  mime = 'application/json',
): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8;` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
