import { describe, expect, it } from 'vitest'
import { loadRows } from '../dataLoader'
import {
  computeGroundTruth,
  regionOptions,
  ambiguousRegions,
  totalsByRegion,
} from '../testingTasks'

/**
 * Kunci jawaban harus konsisten dengan dataset asli. Test ini adalah pengaman:
 * bila CSV diganti, angka yang dinilai akan ikut berubah — bukan diam-diam
 * salah.
 */
const rows = loadRows()
const truth = computeGroundTruth(rows)

describe('ground truth modul pengujian', () => {
  it('T1 — wilayah dengan total tertinggi 2024', () => {
    expect(truth.T1.wilayah).toBe('3201')
    expect(truth.T1.nilai).toBe(5284)
  })

  it('T2 — RS Khusus paling sedikit (bukan RS Umum yang parsial tahun 2019)', () => {
    expect(truth.T2.tahun).toBe(2023)
    expect(truth.T2.nilai).toBe(56)
  })

  it('T3 — wilayah peringkat ke-4 tertinggi 2024 adalah Kabupaten Sukabumi', () => {
    expect(truth.T3.wilayah).toBe('3202')
    expect(truth.T3.nilai).toBe(3635)
  })

  it('T4 — komposisi Garut 2022 tanpa Posyandu = 9,46% & 90,54%', () => {
    expect(truth.T4.pctA).toBeCloseTo(9.46, 2)
    expect(truth.T4.pctB).toBeCloseTo(90.54, 2)
    expect(truth.T4.pctA! + truth.T4.pctB!).toBeCloseTo(100, 1)
  })

  it('T5 — pertumbuhan Puskesmas 2018→2024 sekitar 3,46%', () => {
    expect(truth.T5.pct).toBeCloseTo(3.46, 2)
  })

  it('27 wilayah memiliki nilai 2024 dan suku ke-4 berbeda dari puncak', () => {
    const totals = totalsByRegion(rows, 2024)
    expect(totals.size).toBe(27)
    expect(truth.T3.wilayah).not.toBe(truth.T1.wilayah)
  })

  it('dropdown memuat Kabupaten & Kota Sukabumi sebagai opsi terpisah', () => {
    const opts = regionOptions(rows)
    const suka = opts.filter((o) => o.label.includes('SUKABUMI'))
    expect(suka.map((o) => o.value).sort()).toEqual(['3202', '3272'])
  })

  it('menandai wilayah bernama kembar Kabupaten/Kota', () => {
    const ambiguous = ambiguousRegions(rows)
    expect(ambiguous.has(3202)).toBe(true)
    expect(ambiguous.has(3201)).toBe(true)
    // 3271 = KOTA BOGOR, kembar dengan 3201
    expect(ambiguous.has(3271)).toBe(true)
    // kabupaten yang tidak memiliki kota kembar
    expect(ambiguous.has(3203)).toBe(false)
  })
})
