import { describe, expect, it } from 'vitest'
import {
  CSV_HEADER,
  parseSessionsJson,
  sessionsToCsv,
  sessionsToJson,
} from '../testingExport'
import { fromRow, toRow, type SessionRow } from '../testingStore'
import { sessionDetailText } from '../testingDetail'
import { CONSENT_TEXT, CONSENT_VERSION } from '../testingConsent'
import type { TaskResult, TestingSession } from '../../types/testing'

function task(no: number): TaskResult {
  return {
    taskNo: no,
    taskId: `T${no}` as TaskResult['taskId'],
    answer: {},
    groundTruth: {},
    durationSec: 10,
    withinTarget: true,
    isSuccess: true,
    gaveUp: false,
    errorCount: 0,
  }
}

function session(over: Partial<TestingSession> = {}): TestingSession {
  return {
    id: 'sp_consent_1',
    respondentNama: 'Siti',
    respondentNim: '21012345678902',
    startedAt: '2026-11-30T01:00:00.000Z',
    completedAt: '2026-11-30T01:10:00.000Z',
    consentAt: '2026-11-30T00:59:00.000Z',
    consentVersion: CONSENT_VERSION,
    tasks: [task(1)],
    susAnswers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
    susScore: 55,
    completionRate: 1,
    meanDuration: 10,
    appVersion: '0.0.0',
    userAgent: 'Playwright',
    interruptions: 0,
    ...over,
  }
}

describe('testingConsent', () => {
  it('kalimat persetujuan utuh dan satu versi untuk semua sesi', () => {
    expect(CONSENT_TEXT).toContain('bersedia berpartisipasi secara sukarela')
    expect(CONSENT_TEXT).toContain('paksaan dari pihak mana pun')
    expect(CONSENT_VERSION).toBe('v1')
  })
})

describe('persetujuan — penyimpanan & ekspor', () => {
  it('toRow/fromRow membawa consent_at dan consent_version', () => {
    const row = toRow(session())
    expect(row.consent_at).toBe('2026-11-30T00:59:00.000Z')
    expect(row.consent_version).toBe('v1')

    const back = fromRow(row as SessionRow)
    expect(back.consentAt).toBe('2026-11-30T00:59:00.000Z')
    expect(back.consentVersion).toBe('v1')
  })

  it('sesi lama tanpa persetujuan tetap terbaca sebagai null', () => {
    const row = toRow(session({ consentAt: null, consentVersion: null }))
    expect(row.consent_at).toBeNull()
    expect(row.consent_version).toBeNull()
    expect(fromRow(row as SessionRow).consentAt).toBeNull()
  })

  it('CSV punya tiga kolom persetujuan di akhir tanpa menggeser kolom lama', () => {
    expect(CSV_HEADER.indexOf('consent_at')).toBe(CSV_HEADER.length - 3)
    expect(CSV_HEADER.indexOf('consent_version')).toBe(CSV_HEADER.length - 2)
    expect(CSV_HEADER.indexOf('consent_text')).toBe(CSV_HEADER.length - 1)
    // kolom lama tetap di posisi semula
    expect(CSV_HEADER.indexOf('respondent_nim')).toBe(3)
    expect(CSV_HEADER.indexOf('excluded_reason')).toBe(CSV_HEADER.indexOf('consent') - 1)
  })

  it('nilai persetujuan ikut tertulis di baris CSV', () => {
    const csv = sessionsToCsv([session()])
    const cells = csv.split('\r\n')[1].split(',')
    expect(cells[CSV_HEADER.indexOf('consent')]).toBe('1')
    expect(cells[CSV_HEADER.indexOf('consent_at')]).toBe('2026-11-30T00:59:00.000Z')
    expect(cells[CSV_HEADER.indexOf('consent_version')]).toBe('v1')
    // kalimat lengkap ikut diekspor (kolom terakhir, aman dari pemisah)
    expect(csv).toContain('paksaan dari pihak mana pun')
    expect(csv).toContain('selama proses pengujian berlangsung')
  })

  it('sesi tanpa persetujuan menulis sel kosong, bukan "null"', () => {
    const csv = sessionsToCsv([session({ consentAt: null, consentVersion: null })])
    const cells = csv.split('\r\n')[1].split(',')
    expect(cells[CSV_HEADER.indexOf('consent')]).toBe('0')
    expect(cells[CSV_HEADER.indexOf('consent_at')]).toBe('')
    expect(cells[CSV_HEADER.indexOf('consent_version')]).toBe('')
    expect(cells[CSV_HEADER.indexOf('consent_text')]).toBe('')
  })

  it('JSON lama tanpa field persetujuan tetap bisa diimpor', () => {    const legacy = session()
    delete legacy.consentAt
    delete legacy.consentVersion
    const parsed = parseSessionsJson(sessionsToJson([legacy]))
    expect(parsed).toHaveLength(1)
    expect(parsed[0].consentAt).toBeUndefined()
  })

  it('teks salin menampilkan waktu persetujuan atau "tidak tercatat"', () => {
    expect(sessionDetailText(session())).toContain('Persetujuan : ')
    expect(sessionDetailText(session())).toContain('(v1)')
    expect(
      sessionDetailText(session({ consentAt: null, consentVersion: null })),
    ).toContain('tidak tercatat')
  })
})
