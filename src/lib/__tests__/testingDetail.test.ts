import { describe, expect, it } from 'vitest'
import {
  formatDateTime,
  formatSpan,
  formatTaskValues,
  num,
  sessionDetailText,
  sessionTaskDetails,
  susDetail,
  taskStatus,
} from '../testingDetail'
import type { TaskResult, TestingSession } from '../../types/testing'

function task(no: number, extra?: Partial<TaskResult>): TaskResult {
  return {
    taskNo: no,
    taskId: `T${no}` as TaskResult['taskId'],
    answer: {},
    groundTruth: {},
    durationSec: 12.5,
    withinTarget: true,
    isSuccess: true,
    gaveUp: false,
    errorCount: null,
    ...extra,
  }
}

function session(over: Partial<TestingSession> = {}): TestingSession {
  return {
    id: 'sp_1',
    respondentNama: 'Budi',
    respondentNim: '21012345678901',
    startedAt: '2026-11-29T01:00:00.000Z',
    completedAt: '2026-11-29T01:10:00.000Z',
    tasks: [
      task(1, { answer: { wilayah: '3201', nilai: 5284 }, groundTruth: { wilayah: '3201', nilai: 5284 } }),
      task(2, { answer: { tahun: 2023, nilai: 56 }, groundTruth: { tahun: 2023, nilai: 56 } }),
      task(3, { gaveUp: true, isSuccess: false, answer: {}, groundTruth: { wilayah: '3202', nilai: 3635 } }),
      task(4, { answer: { pctA: 9.5, pctB: 90.5 }, groundTruth: { pctA: 9.46, pctB: 90.54 } }),
      task(5, { interrupted: true, isSuccess: false, answer: {}, groundTruth: { pct: 3.46 } }),
      task(
        6,
        {
          answer: { jenis: 'POSYANDU', tahun: 2019, nilai: 27 },
          groundTruth: { jenis: 'POSYANDU', tahun: 2019, nilai: 27 },
          chartClicks: 3,
          errorCount: 1,
          errorEvents: [
            {
              kind: 'chart',
              chart: 'tren',
              detail: 'soal meminta Heatmap Kualitas Data, yang diklik Tren Fasilitas (line chart)',
              at: '2026-11-29T01:05:00.000Z',
            },
          ],
        },
      ),
    ],
    susAnswers: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2],
    susScore: 55,
    completionRate: 0.6,
    meanDuration: 12.5,
    appVersion: '0.0.0',
    userAgent: 'Playwright',
    interruptions: 1,
    ...over,
  }
}

describe('testingDetail — format angka', () => {
  it('memakai gaya Indonesia dan tanda pisah untuk nilai kosong', () => {
    expect(num(5284)).toBe('5.284')
    expect(num(9.46)).toBe('9,46')
    expect(num(undefined)).toBe('—')
  })

  it('menampilkan wilayah T1/T3 sebagai nama + kode bila nama tersedia', () => {
    // tanpa dataset nama, kode saja tetap terbaca
    expect(formatTaskValues('T1', { wilayah: '3201', nilai: 5284 })).toContain('5.284 unit')
    expect(formatTaskValues('T3', { wilayah: '3202', nilai: 3635 })).toContain('3202')
  })

  it('menampilkan T2, T4, T5, T6 dalam bentuk manusiawi', () => {
    expect(formatTaskValues('T2', { tahun: 2023, nilai: 56 })).toBe('2023 · 56 unit')
    expect(formatTaskValues('T4', { pctA: 9.5, pctB: 90.5 })).toBe(
      'RS Umum 9,5% · Puskesmas 90,5%',
    )
    expect(formatTaskValues('T5', { pct: 3.46 })).toBe('3,46%')
    expect(formatTaskValues('T6', { jenis: 'POSYANDU', tahun: 2019, nilai: 27 })).toBe(
      'Posyandu · 2019 · 27 sel',
    )
  })

  it('nilai kosong tidak menjadi NaN atau undefined', () => {
    expect(formatTaskValues('T5', {})).toBe('—')
    expect(formatTaskValues('T1', {})).toBe('—')
    expect(formatTaskValues('T6', {})).toBe('— · — · —')
  })
})

describe('testingDetail — status & durasi', () => {
  it('urutan status: terputus menang atas menyerah dan salah', () => {
    expect(taskStatus(task(1, { interrupted: true, gaveUp: true, isSuccess: false })).tone).toBe(
      'terputus',
    )
    expect(taskStatus(task(1, { gaveUp: true, isSuccess: false })).tone).toBe('menyerah')
    expect(taskStatus(task(1, { isSuccess: false })).tone).toBe('salah')
    expect(taskStatus(task(1)).tone).toBe('benar')
  })

  it('durasi sesi diformat menit + detik', () => {
    expect(formatSpan('2026-11-29T01:00:00.000Z', '2026-11-29T01:10:00.000Z')).toBe('10 m 0 s')
    expect(formatSpan('2026-11-29T01:00:00.000Z', '2026-11-29T01:00:45.000Z')).toBe('45 s')
    expect(formatSpan('2026-11-29T01:10:00.000Z', '2026-11-29T01:00:00.000Z')).toBe('—')
  })

  it('waktu kosong/rusak tidak melempar error', () => {
    expect(formatDateTime(null)).toBe('—')
    expect(formatDateTime('bukan tanggal')).toBe('—')
    expect(formatDateTime('2026-11-29T01:00:00.000Z')).not.toBe('—')
  })
})

describe('testingDetail — rincian per sesi', () => {
  it('setiap task punya soal, jawaban, kunci, dan status', () => {
    const d = sessionTaskDetails(session())
    expect(d).toHaveLength(6)
    expect(d[0].prompt.length).toBeGreaterThan(10)
    expect(d[0].answer).toContain('5.284')
    expect(d[2].status.tone).toBe('menyerah')
    expect(d[4].status.tone).toBe('terputus')
    expect(d[5].answer).toBe('Posyandu · 2019 · 27 sel')
  })

  it('rincian error & klik ikut terbaca per task', () => {
    const d = sessionTaskDetails(session())
    expect(d[0].chartClicks).toBeNull()
    expect(d[5].chartClicks).toBe(3)
    expect(d[5].errorCount).toBe(1)
    expect(d[5].errorDetail[0]).toContain('Heatmap')
  })

  it('filter snapshot ikut terbaca', () => {
    const d = sessionTaskDetails(
      session({
        tasks: [
          task(4, {
            answer: { pctA: 9.5, pctB: 90.5 },
            filterSnapshot: { tahun: 2022, jenis: 'SEMUA', kabupaten: '3205' },
          }),
        ],
      }),
    )
    expect(d[0].filter).toContain('2022')
    expect(d[0].filter).toContain('GARUT')
  })

  it('filter "SEMUA" ditulis sebagai kata, bukan kode', () => {
    const d = sessionTaskDetails(
      session({
        tasks: [
          task(5, {
            answer: { pct: 3.46 },
            filterSnapshot: { tahun: 2024, jenis: 'SEMUA', kabupaten: 'SEMUA' },
          }),
        ],
      }),
    )
    expect(d[0].filter).toContain('semua wilayah')
    expect(d[0].filter).toContain('jenis semua')
  })

  it('SUS lengkap 10 baris dengan pernyataan dan jawaban', () => {
    const s = susDetail(session())
    expect(s).toHaveLength(10)
    expect(s[0].answer).toBe(4)
    expect(s[1].answer).toBe(2)
    expect(s[0].item.length).toBeGreaterThan(10)
  })

  it('teks salin memuat identitas, keenam task, SUS, dan error', () => {
    const text = sessionDetailText(session())
    expect(text).toContain('21012345678901')
    expect(text).toContain('Task 1')
    expect(text).toContain('Task 5')
    expect(text).toContain('Task 6')
    expect(text).toContain('SUS')
    expect(text).toContain('Skor SUS')
    expect(text).toContain('Error')
    expect(text).toContain('salah klik')
    expect(text).not.toContain('undefined')
    expect(text).not.toContain('NaN')
  })
})
