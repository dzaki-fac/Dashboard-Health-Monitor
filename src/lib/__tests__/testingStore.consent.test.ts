import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Regresi: kolom `consent_at` hanya ada setelah migrasi 0005 dijalankan.
 * Tanpa fallback, satu kolom catatan yang belum ada membuat SELURUH jawaban
 * responden gagal tersimpan. Test ini memalsukan klien Supabase supaya kedua
 * jalur (kolom ada / belum ada) bisa diperiksa tanpa menyentuh database.
 * Environment test adalah `node`, jadi localStorage dipalsukan di sini.
 */

type Row = Record<string, unknown>
type Call = { table: string; row: Row }

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
})

const calls: Call[] = []
let responses: Array<{ message: string } | null> = []

const fakeClient = {
  from: (table: string) => ({
    insert: (row: Row) => {
      calls.push({ table, row })
      const error = responses.shift() ?? null
      const result = Promise.resolve({ error })
      return Object.assign(result, {
        abortSignal: () => result,
      })
    },
  }),
}

vi.mock('../supabaseClient', () => ({
  hasSupabase: true,
  getSupabaseAnon: () => fakeClient,
  getSupabase: () => null,
  TABLE_SESSIONS: 'testing_sessions',
}))

const { insertSession, readPending, writePending } = await import('../testingStore')
const { CONSENT_VERSION } = await import('../testingConsent')
import type { TestingSession } from '../../types/testing'

function session(over: Partial<TestingSession> = {}): TestingSession {
  return {
    id: 'sp_fallback_1',
    respondentNama: 'Siti',
    respondentNim: '21012345678903',
    startedAt: '2026-11-30T01:00:00.000Z',
    completedAt: '2026-11-30T01:10:00.000Z',
    consentAt: '2026-11-30T00:59:00.000Z',
    consentVersion: CONSENT_VERSION,
    tasks: [],
    susAnswers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
    susScore: 55,
    completionRate: 1,
    meanDuration: 10,
    appVersion: '0.0.0',
    userAgent: 'vitest',
    interruptions: 0,
    ...over,
  }
}

beforeEach(() => {
  calls.length = 0
  responses = []
  writePending([])
  localStorage.clear()
})

describe('insertSession — kolom consent_* belum ada', () => {
  it('mengirim consent_at pada percobaan pertama', async () => {
    await insertSession(session())
    expect(calls[0].row.consent_at).toBe('2026-11-30T00:59:00.000Z')
  })

  it('mencoba ulang tanpa consent_* dan tetap menyimpan jawaban', async () => {
    responses = [
      { message: "Could not find the 'consent_at' column of 'testing_sessions' in the schema cache" },
      null,
    ]
    const res = await insertSession(session())

    expect(calls).toHaveLength(2)
    expect(calls[1].row.consent_at).toBeNull()
    expect(calls[1].row.consent_version).toBeNull()
    // jawaban & skor tidak ikut dibuang
    expect(calls[1].row.respondent_nim).toBe('21012345678903')
    expect(calls[1].row.sus_score).toBe(55)

    expect(res.saved).toBe(true)
    expect(res.mode).toBe('server')
    expect(res.message).toContain('0005')
    // baris yang sudah masuk server tidak lagi menggantung di buffer
    expect(readPending()).toHaveLength(0)
  })

  it('galat lain tidak memicu percobaan ulang', async () => {
    responses = [{ message: 'new row violates row-level security policy' }]
    const res = await insertSession(session())

    expect(calls).toHaveLength(1)
    expect(res.saved).toBe(false)
    expect(res.mode).toBe('local')
    expect(readPending()).toHaveLength(1)
  })

  it('sesi tanpa persetujuan tidak mencoba ulang sama sekali', async () => {
    responses = [{ message: "Could not find the 'consent_at' column" }]
    await insertSession(session({ consentAt: null, consentVersion: null }))
    expect(calls).toHaveLength(1)
  })
})
