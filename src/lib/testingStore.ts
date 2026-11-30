import type { TestingSession } from '../types/testing'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase, getSupabaseAnon, TABLE_SESSIONS } from './supabaseClient'

const PENDING_KEY = 'jabar.testing.pending'

/** timeout request insert agar UI tidak menggantung saat jaringan lab mati */
const INSERT_TIMEOUT_MS = 8000

export interface StoreResult {
  saved: boolean
  /** 'server' bila tersimpan ke Supabase, 'local' bila hanya buffer */
  mode: 'server' | 'local'
  message?: string
}

/* ----------------------------- baris ↔ sesi ----------------------------- */

/** bentuk baris Supabase (snake_case) */
export interface SessionRow {
  id: string
  respondent_nama: string
  respondent_nim: string
  started_at: string
  completed_at: string
  created_at: string
  consent_at: string | null
  consent_version: string | null
  tasks: TestingSession['tasks']
  sus_answers: number[]
  sus_score: number
  completion_rate: number
  mean_duration: number
  interruptions: number
  app_version: string | null
  user_agent: string | null
  excluded_at: string | null
  excluded_reason: string | null
  excluded_by: string | null
}

export function toRow(s: TestingSession): Omit<SessionRow, 'created_at'> {
  return {
    id: s.id,
    respondent_nama: s.respondentNama,
    respondent_nim: s.respondentNim,
    started_at: s.startedAt,
    completed_at: s.completedAt,
    consent_at: s.consentAt ?? null,
    consent_version: s.consentVersion ?? null,
    tasks: s.tasks,
    sus_answers: [...s.susAnswers],
    sus_score: s.susScore,
    completion_rate: s.completionRate,
    mean_duration: s.meanDuration,
    interruptions: s.interruptions,
    app_version: s.appVersion,
    user_agent: s.userAgent,
    excluded_at: s.excludedAt ?? null,
    excluded_reason: s.excludedReason ?? null,
    excluded_by: s.excludedBy ?? null,
  }
}

export function fromRow(r: SessionRow): TestingSession {
  return {
    id: r.id,
    respondentNama: r.respondent_nama,
    respondentNim: r.respondent_nim,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    consentAt: r.consent_at,
    consentVersion: r.consent_version,
    tasks: r.tasks,
    susAnswers: r.sus_answers as TestingSession['susAnswers'],
    susScore: r.sus_score,
    completionRate: r.completion_rate,
    meanDuration: r.mean_duration,
    interruptions: r.interruptions ?? 0,
    appVersion: r.app_version ?? '',
    userAgent: r.user_agent ?? '',
    excludedAt: r.excluded_at,
    excludedReason: r.excluded_reason,
    excludedBy: r.excluded_by,
  }
}

/* --------------------------- buffer lokal --------------------------- */

export function readPending(): TestingSession[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as TestingSession[]) : []
  } catch {
    return []
  }
}

export function writePending(sessions: TestingSession[]): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(sessions))
  } catch {
    /* storage penuh / private mode — abaikan, ekspor CSV tetap tersedia */
  }
}

function pushPending(s: TestingSession): void {
  const list = readPending().filter((x) => x.id !== s.id)
  list.push(s)
  writePending(list)
}

function removePending(id: string): void {
  writePending(readPending().filter((x) => x.id !== id))
}

/* ---------------------------- operasi ---------------------------- */

/**
 * Pesan simpan untuk UI. Pesan mentah Postgres (mis. `permission denied for
 * table testing_sessions`) tidak boleh muncul di layar responden: cukup
 * dicatat di console untuk penguji, sementara responden melihat kalimat yang
 * bisa ditindaklanjuti.
 */
function friendlySaveMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : 'Gagal menyimpan ke server.'
  if (typeof console !== 'undefined') console.error('[testing] gagal simpan:', raw)
  if (/row-level security|violates row-level/i.test(raw)) {
    return 'Jawaban tidak lolos pemeriksaan server. Beri tahu penguji dan tunjukkan berkas jawaban yang Anda unduh.'
  }
  if (/permission denied|forbidden|unauthorized|jwt|401|403/i.test(raw)) {
    return 'Server penguji menolak penyimpanan. Jawaban tetap aman di browser ini; unduh berkas jawaban lalu kirim ke penguji.'
  }
  if (/timeout|timed out|network|fetch|failed to fetch|abort/i.test(raw)) {
    return 'Server penguji tidak terjangkau. Jawaban tetap aman di browser ini; unduh berkas jawaban lalu kirim ke penguji.'
  }
  return 'Belum tersimpan ke server. Jawaban tetap aman di browser ini; unduh berkas jawaban lalu kirim ke penguji.'
}

/**
 * Kolom `consent_at` / `consent_version` baru ada setelah migrasi
 * `0005_consent.sql` dijalankan. Bila penguji lupa menjalankannya, PostgREST
 * menolak seluruh insert dengan `PGRST204 column tidak ditemukan` dan
 * responden kehilangan jawaban hanya karena satu kolom catatan.
 *
 * Baris tanpa persetujuan dipangkas kolomnya, lalu dicoba sekali lagi. Yang
 * hilang hanya catatan persetujuan — jawaban, skor, dan error tetap utuh.
 */
function isMissingConsentColumn(message: string): boolean {
  return /consent_(at|version)/i.test(message) && /column|schema cache/i.test(message)
}

async function insertRow(
  sb: SupabaseClient,
  row: ReturnType<typeof toRow>,
): Promise<{ error: { message: string } | null; dropped: boolean }> {
  const first = await sb
    .from(TABLE_SESSIONS)
    .insert(row)
    .abortSignal(AbortSignal.timeout(INSERT_TIMEOUT_MS))
  if (!first.error) return { error: null, dropped: false }

  if (row.consent_at !== null && isMissingConsentColumn(first.error.message)) {
    if (typeof console !== 'undefined') {
      console.error(
        '[testing] kolom consent_* belum ada. Jalankan supabase/migrations/0005_consent.sql. ' +
          'Jawaban tetap disimpan tanpa catatan persetujuan.',
      )
    }
    const retry = await sb
      .from(TABLE_SESSIONS)
      .insert({ ...row, consent_at: null, consent_version: null })
      .abortSignal(AbortSignal.timeout(INSERT_TIMEOUT_MS))
    return { error: retry.error, dropped: !retry.error }
  }
  return { error: first.error, dropped: false }
}

/** simpan satu sesi; selalu buffer dulu agar tidak hilang bila jaringan mati */
export async function insertSession(s: TestingSession): Promise<StoreResult> {
  pushPending(s)
  // Client khusus anon: insert responden tidak boleh memakai sesi login penguji.
  const sb = getSupabaseAnon()
  if (!sb) {
    return {
      saved: false,
      mode: 'local',
      message: 'Supabase belum dikonfigurasi. Data tersimpan di browser ini.',
    }
  }
  try {
    const { error, dropped } = await insertRow(sb, toRow(s))
    if (error) throw new Error(error.message)
    removePending(s.id)
    return {
      saved: true,
      mode: 'server',
      message: dropped
        ? 'Tersimpan, tetapi catatan persetujuan belum bisa ditulis ke server (migrasi 0005 belum dijalankan).'
        : undefined,
    }
  } catch (e) {
    return { saved: false, mode: 'local', message: friendlySaveMessage(e) }
  }
}

/** kirim ulang semua sesi yang masih tertahan di browser */
export async function syncPending(): Promise<{ sent: number; failed: number }> {
  // Tetap memakai client anon: tombol Sinkronkan ditekan dari halaman admin
  // yang sedang login, dan role `authenticated` tidak diberi izin INSERT.
  const sb = getSupabaseAnon()
  const pending = readPending()
  if (!sb || pending.length === 0) return { sent: 0, failed: pending.length }

  let sent = 0
  let failed = 0
  for (const s of pending) {
    try {
      const { error } = await insertRow(sb, toRow(s))
      if (error) throw new Error(error.message)
      removePending(s.id)
      sent++
    } catch {
      failed++
    }
  }
  return { sent, failed }
}

/** daftar sesi (butuh login admin) */
export async function listSessions(): Promise<TestingSession[]> {
  const sb = getSupabase()
  if (!sb) return []
  const { data, error } = await sb
    .from(TABLE_SESSIONS)
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data as SessionRow[]).map(fromRow)
}

/** kecualikan (soft delete) — baris tetap ada sebagai audit */
export async function excludeSession(
  id: string,
  reason: string,
  by: string,
): Promise<void> {
  const sb = getSupabase()
  if (!sb) throw new Error('Supabase belum dikonfigurasi')
  const { error } = await sb
    .from(TABLE_SESSIONS)
    .update({
      excluded_at: new Date().toISOString(),
      excluded_reason: reason,
      excluded_by: by,
    })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

/** buka kembali sesi yang dikecualikan */
export async function restoreSession(id: string): Promise<void> {
  const sb = getSupabase()
  if (!sb) throw new Error('Supabase belum dikonfigurasi')
  const { error } = await sb
    .from(TABLE_SESSIONS)
    .update({ excluded_at: null, excluded_reason: null, excluded_by: null })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

/** hapus permanen (khusus salah input berat) */
export async function deleteSession(id: string): Promise<void> {
  const sb = getSupabase()
  if (!sb) throw new Error('Supabase belum dikonfigurasi')
  const { error } = await sb.from(TABLE_SESSIONS).delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** nomor sesi aktif di server (deteksi mode) */
export async function countSessions(): Promise<number | null> {
  const sb = getSupabase()
  if (!sb) return null
  const { count, error } = await sb
    .from(TABLE_SESSIONS)
    .select('id', { count: 'exact', head: true })
  if (error) return null
  return count ?? 0
}
