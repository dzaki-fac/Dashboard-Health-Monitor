import { describe, expect, it } from 'vitest'
import { summarize, meanSd, activeSessions } from '../testingSummarize'
import { sessionsToCsv, CSV_HEADER, escapeCsv, sessionsToJson, parseSessionsJson } from '../testingExport'
import type { TaskResult, TestingSession } from '../../types/testing'

function task(no: number, isSuccess: boolean, durationSec: number, extra?: Partial<TaskResult>): TaskResult {
  return {
    taskNo: no,
    taskId: `T${no}` as TaskResult['taskId'],
    answer: {},
    groundTruth: {},
    durationSec,
    withinTarget: durationSec <= 30,
    isSuccess,
    gaveUp: false,
    errorCount: null,
    ...extra,
  }
}

function session(over: Partial<TestingSession> = {}): TestingSession {
  return {
    id: 'sp_1',
    respondentNama: 'Budi',
    respondentNim: '21012345',
    startedAt: '2026-11-29T01:00:00.000Z',
    completedAt: '2026-11-29T01:10:00.000Z',
    tasks: [task(1, true, 10), task(2, true, 20), task(3, false, 30), task(4, true, 40), task(5, true, 50)],
    susAnswers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
    susScore: 70,
    completionRate: 0.8,
    meanDuration: 30,
    appVersion: '0.0.0',
    userAgent: 'test',
    interruptions: 0,
    ...over,
  }
}

describe('meanSd', () => {
  it('null untuk himpunan kosong (tanpa pembagian nol)', () => {
    expect(meanSd([])).toEqual({ mean: null, sd: null })
  })

  it('simpangan baku 0 untuk satu titik', () => {
    expect(meanSd([42])).toEqual({ mean: 42, sd: 0 })
  })

  it('memakai simpangan baku sampel (n−1)', () => {
    const { mean, sd } = meanSd([2, 4, 4, 4, 5, 5, 7, 9])
    expect(mean).toBe(5)
    expect(sd).toBeCloseTo(2.138, 3)
  })
})

describe('summarize — metrik ISO 9241-11', () => {
  it('menghitung completion, durasi, dan SUS dari sesi aktif', () => {
    const s = summarize([session()])
    expect(s.n).toBe(1)
    expect(s.completionRate).toBeCloseTo(0.8, 5)
    expect(s.meanDuration).toBeCloseTo(30, 5)
    expect(s.meanSus).toBe(70)
  })

  it('menilai lulus/gagal terhadap target praktikum', () => {
    expect(summarize([session()]).pass).toEqual({
      completion: false, // 80% < 90%
      duration: true, // 30 ≤ 30
      sus: false, // 70 < 75
    })
  })

  it('mengabaikan sesi yang dikecualikan dari seluruh rekap', () => {
    const good = session({
      tasks: [task(1, true, 5), task(2, true, 5), task(3, true, 5), task(4, true, 5), task(5, true, 5)],
      susScore: 90,
    })
    const bogus = session({ id: 'sp_2', excludedAt: '2026-11-29T02:00:00.000Z', susScore: 10 })
    const s = summarize([good, bogus])
    expect(s.n).toBe(1)
    expect(s.completionRate).toBe(1)
    expect(s.meanSus).toBe(90)
    expect(activeSessions([good, bogus])).toHaveLength(1)
  })

  it('null bila tidak ada sesi (bukan 0 yang menyesatkan)', () => {
    const s = summarize([])
    expect(s.n).toBe(0)
    expect(s.completionRate).toBeNull()
    expect(s.meanSus).toBeNull()
    expect(s.pass.completion).toBe(false)
  })

  it('merinci per task: success rate & rata-rata durasi', () => {
    const s = summarize([session()])
    expect(s.perTask).toHaveLength(6)
    expect(s.perTask[0].n).toBe(1)
    expect(s.perTask[0].successRate).toBe(1)
    expect(s.perTask[2].successRate).toBe(0) // T3 salah
  })

  it('error rate dihitung dari klik diagram + submit, bukan dari nol', () => {
    const s = summarize([
      session({
        tasks: [
          task(1, true, 10, { errorCount: 0, chartClicks: 3, errorEvents: [] }),
          task(2, false, 20, {
            errorCount: 1,
            chartClicks: 1,
            errorEvents: [{ kind: 'chart', chart: 'komposisi', detail: 'salah diagram', at: '2026-11-29T01:00:00.000Z' }],
          }),
        ],
      }),
    ])
    expect(s.perTask[0].errorRate).toBe(0)
    // task 2: 1 error / (1 klik + 1 submit) = 50%
    expect(s.perTask[1].errorRate).toBe(50)
    // sesi: 1 error / (4 klik + 2 submit) = 16,67%
    expect(s.errorRate).toBeCloseTo((1 / 6) * 100, 6)
  })

  it('sesi lama tanpa data klik menghasilkan errorRate null (bukan 0%)', () => {
    const s = summarize([session()])
    expect(s.errorRate).toBeNull()
    expect(s.perTask[0].errorRate).toBeNull()
  })

  it('meanError terisi bila error_count sudah dicatat', () => {
    const s = summarize([
      session({
        tasks: [task(1, true, 10, { errorCount: 2 }), task(2, true, 20, { errorCount: 4 })],
      }),
    ])
    expect(s.perTask[0].meanError).toBe(2)
    expect(s.perTask[1].meanError).toBe(4)
    expect(s.meanError).toBe(3)
  })

  it('sesi lama dengan error_count null tidak menggeser rata-rata', () => {
    const s = summarize([session()])
    expect(s.meanError).toBeNull()
    expect(s.perTask[0].meanError).toBeNull()
  })

  it('task terputus tidak menggeser rata-rata durasi', () => {
    const measured = session({
      tasks: [task(1, true, 10), task(2, true, 20, { interrupted: true, durationSec: 0 })],
    })
    const s = summarize([measured])
    // hanya task 1 yang benar-benar terukur
    expect(s.meanDuration).toBe(10)
    expect(s.perTask[1].meanDuration).toBeNull()
    expect(s.perTask[1].n).toBe(1)
  })
})

describe('ekspor CSV', () => {
  it('escape sel yang mengandung pemisah/kutip', () => {
    expect(escapeCsv('budi')).toBe('budi')
    expect(escapeCsv('a,b')).toBe('"a,b"')
    expect(escapeCsv('kata "kutip"')).toBe('"kata ""kutip"""')
    expect(escapeCsv(null)).toBe('')
  })

  it('satu baris per task dengan header tetap', () => {
    const csv = sessionsToCsv([session()])
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe(CSV_HEADER.join(','))
    expect(lines).toHaveLength(1 + 5)
  })

  it('mengecualikan baris excluded secara default', () => {
    const bogus = session({ id: 'sp_2', excludedAt: '2026-11-29T02:00:00.000Z', excludedReason: 'asal' })
    expect(sessionsToCsv([session(), bogus]).split('\r\n')).toHaveLength(6)
    expect(sessionsToCsv([session(), bogus], { includeExcluded: true }).split('\r\n')).toHaveLength(11)
  })

  it('menulis jawaban dan kunci jawaban', () => {
    const s = session({
      tasks: [
        task(1, true, 10, {
          answer: { wilayah: '3201', nilai: 5284 },
          groundTruth: { wilayah: '3201', nilai: 5284 },
        }),
      ],
    })
    const csv = sessionsToCsv([s])
    expect(csv).toContain('wilayah: 3201')
    expect(csv).toContain('nilai: 5284')
  })

  it('kolom error_count, error_rate, error_events, chart_clicks terisi', () => {
    const s = session({
      tasks: [
        task(1, true, 10, {
          chartClicks: 4,
          errorCount: 2,
          errorEvents: [
            { kind: 'chart', chart: 'komposisi', detail: 'salah diagram', at: '2026-11-29T01:00:00.000Z' },
            { kind: 'filter', detail: 'filter salah', at: '2026-11-29T01:00:00.000Z' },
          ],
        }),
      ],
    })
    const cells = sessionsToCsv([s]).split('\r\n')[1].split(',')
    // 2 error / (4 klik + 1 submit) = 40,0%
    expect(cells[CSV_HEADER.indexOf('error_count')]).toBe('2')
    expect(cells[CSV_HEADER.indexOf('error_rate')]).toBe('40.0')
    expect(cells[CSV_HEADER.indexOf('error_events')]).toContain('salah diagram')
    expect(cells[CSV_HEADER.indexOf('chart_clicks')]).toBe('4')
  })

  it('sesi lama tanpa data klik: kolom error dikosongkan, bukan 0', () => {
    const cells = sessionsToCsv([session()]).split('\r\n')[1].split(',')
    expect(cells[CSV_HEADER.indexOf('error_count')]).toBe('')
    expect(cells[CSV_HEADER.indexOf('error_rate')]).toBe('')
    expect(cells[CSV_HEADER.indexOf('error_events')]).toBe('')
    expect(cells[CSV_HEADER.indexOf('chart_clicks')]).toBe('')
  })
})

describe('serah-terima JSON (tanpa Supabase)', () => {
  it('bolak-balik mempertahankan seluruh sesi', () => {
    const s = session()
    const round = parseSessionsJson(sessionsToJson([s]))
    expect(round).toHaveLength(1)
    expect(round[0].respondentNim).toBe(s.respondentNim)
    expect(round[0].tasks).toHaveLength(5)
    expect(round[0].susAnswers).toEqual(s.susAnswers)
  })

  it('menerima array sesi polos, bukan hanya berkas berpembungkus', () => {
    expect(parseSessionsJson(JSON.stringify([session()]))).toHaveLength(1)
  })

  it('memberi galat jelas untuk berkas rusak / bukan sesi', () => {
    expect(() => parseSessionsJson('bukan json')).toThrow(/JSON/)
    expect(() => parseSessionsJson('{"sessions":[]}')).toThrow(/Tidak ada sesi/)
    expect(() => parseSessionsJson(JSON.stringify([{ id: 'x' }]))).toThrow(/Tidak ada sesi/)
  })

  it('membuang entri yang tidak berbentuk sesi, menyisakan yang valid', () => {
    const mixed = JSON.stringify({ sessions: [session(), { id: 'rusak' }] })
    expect(parseSessionsJson(mixed)).toHaveLength(1)
  })
})
