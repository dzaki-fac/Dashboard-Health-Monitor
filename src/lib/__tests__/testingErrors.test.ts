import { describe, expect, it } from 'vitest'
import {
  chartError,
  classifyClick,
  countErrors,
  describeRequiredFilter,
  describeSnapshot,
  expectedChartForTask,
  filterError,
  sessionErrorPerTask,
  sessionErrorStats,
  type ChartId,
} from '../testingErrors'
import { CHART_LABEL } from '../testingCharts'
import { TASKS } from '../testingTasks'
import type { TaskResult, TestingSession } from '../../types/testing'

const AT = '2026-11-29T01:00:00.000Z'

function task(no: number, extra?: Partial<TaskResult>): TaskResult {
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
    ...extra,
  }
}

function session(tasks: TaskResult[]): TestingSession {
  return {
    id: 'sp_1',
    respondentNama: 'Budi',
    respondentNim: '21012345678901',
    startedAt: AT,
    completedAt: AT,
    tasks,
    susAnswers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
    susScore: 70,
    completionRate: 1,
    meanDuration: 10,
    appVersion: '0.0.0',
    userAgent: 'test',
    interruptions: 0,
  }
}

describe('testingErrors — diagram yang diharapkan', () => {
  it('setiap task punya satu diagram yang benar', () => {
    expect(expectedChartForTask('T1')).toBe('peta')
    expect(expectedChartForTask('T2')).toBe('tren')
    expect(expectedChartForTask('T3')).toBe('peringkat')
    expect(expectedChartForTask('T4')).toBe('komposisi')
    expect(expectedChartForTask('T5')).toBe('pertumbuhan')
    expect(expectedChartForTask('T6')).toBe('heatmap')
  })

  it('klik diagram lain = salah (kasus line chart vs stacked bar)', () => {
    expect(classifyClick('T2', 'tren')).toBe('correct')
    expect(classifyClick('T2', 'komposisi')).toBe('wrong')
    expect(classifyClick('T4', 'komposisi')).toBe('correct')
    expect(classifyClick('T4', 'tren')).toBe('wrong')
  })

  it('pesan salah klik menyebut kedua diagram dengan namanya', () => {
    const e = chartError('T2', 'komposisi')
    expect(e.kind).toBe('chart')
    expect(e.chart).toBe('komposisi')
    expect(e.detail).toContain(CHART_LABEL.tren)
    expect(e.detail).toContain(CHART_LABEL.komposisi)
    expect(e.detail).toMatch(/soal meminta/)
  })
})

describe('testingErrors — rekap', () => {
  it('countErrors aman untuk undefined', () => {
    expect(countErrors(undefined)).toBe(0)
    expect(countErrors([])).toBe(0)
    expect(countErrors([filterError('x'), chartError('T2', 'komposisi')])).toBe(2)
  })

  it('rate = (salah klik + salah filter) / (klik + submit)', () => {
    const stats = sessionErrorStats([
      session([
        task(1, { chartClicks: 4, errorEvents: [] }),
        task(2, {
          chartClicks: 2,
          errorCount: 2,
          errorEvents: [chartError('T2', 'komposisi'), chartError('T2', 'komposisi')],
        }),
      ]),
    ])
    expect(stats.clicks).toBe(6)
    expect(stats.errors).toBe(2)
    expect(stats.byKind).toEqual({ chart: 2, filter: 0 })
    expect(stats.hasData).toBe(true)
    // 2 error / (6 klik + 2 submit) = 25%
    expect(stats.rate).toBeCloseTo(25, 6)
  })

  it('salah filter ikut terhitung dan dipisah dari salah klik', () => {
    const stats = sessionErrorStats([
      session([
        task(4, {
          chartClicks: 1,
          errorCount: 1,
          errorEvents: [filterError('seharusnya tahun 2022, terpasang tahun 2024')],
        }),
      ]),
    ])
    expect(stats.byKind.filter).toBe(1)
    expect(stats.byKind.chart).toBe(0)
    // 1 error / (1 klik + 1 submit) = 50%
    expect(stats.rate).toBe(50)
  })

  it('sesi lama tanpa data klik: rate null, bukan 0%', () => {
    const stats = sessionErrorStats([session([task(1), task(2)])])
    expect(stats.hasData).toBe(false)
    expect(stats.clicks).toBeNull()
    expect(stats.rate).toBeNull()
  })

  it('rincian per task untuk tabel admin', () => {
    const rows = sessionErrorPerTask(
      session([task(1, { chartClicks: 3 }), task(2, { chartClicks: 1, errorCount: 1 })]),
    )
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ taskNo: 1, errors: 0, clicks: 3 })
    expect(rows[1]).toMatchObject({ taskNo: 2, errors: 1, clicks: 1 })
  })
})

describe('testingErrors — snapshot filter dalam bahasa manusia', () => {
  it('menuliskan SEMUA sebagai kata', () => {
    expect(describeSnapshot({ tahun: 2024, jenis: 'SEMUA', kabupaten: 'SEMUA' })).toContain(
      'semua wilayah',
    )
    expect(describeSnapshot({ tahun: 2024, jenis: 'PUSKESMAS', kabupaten: 'SEMUA' })).toContain(
      'Puskesmas',
    )
  })

  it('menyebut syarat filter T4/T5 untuk pesan kesalahan', () => {
    expect(describeRequiredFilter('T4')).toContain('2022')
    expect(describeRequiredFilter('T5')).toContain('2024')
    expect(describeRequiredFilter('T1')).toBe('tanpa syarat filter')
  })
})

describe('ChartId — label lengkap', () => {
  it('semua id diagram punya label manusiawi', () => {
    const ids: ChartId[] = ['peta', 'tren', 'peringkat', 'komposisi', 'pertumbuhan', 'heatmap']
    for (const id of ids) expect(CHART_LABEL[id].length).toBeGreaterThan(3)
  })

  it('label task dan pesan salah klik memakai nama diagram yang sama', () => {
    // satu grafik = satu nama: label task harus persis `CHART_LABEL` miliknya
    for (const t of TASKS) {
      expect(t.label).toBe(CHART_LABEL[expectedChartForTask(t.id)])
      expect(t.label).not.toMatch(/^Diagram \d/)
    }
    // pesan salah klik menyebut nama baku, bukan istilah chart tersendiri
    const e = chartError('T2', 'komposisi')
    expect(e.detail).toBe(
      `soal meminta ${CHART_LABEL.tren}, yang diklik ${CHART_LABEL.komposisi}`,
    )
  })
})
