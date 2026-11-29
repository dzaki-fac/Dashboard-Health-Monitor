import { describe, expect, it } from 'vitest'
import { SUS_ITEMS, isCompleteSus, susScore, toSusAnswers } from '../sus'

describe('SUS — rumus Brooke', () => {
  it('10 pernyataan baku', () => {
    expect(SUS_ITEMS).toHaveLength(10)
  })

  it('seluruh jawaban 5 (straight-lining) → 50, bukan 100', () => {
    // Artefak rumus Brooke: item positif memberi 4, item negatif memberi 0
    expect(susScore([5, 5, 5, 5, 5, 5, 5, 5, 5, 5])).toBe(50)
  })

  it('seluruh jawaban 1 (straight-lining negatif) → 50', () => {
    expect(susScore([1, 1, 1, 1, 1, 1, 1, 1, 1, 1])).toBe(50)
  })

  it('kombinasi paling positif (ganjil 5, genap 1) → 100', () => {
    expect(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100)
  })

  it('kombinasi paling negatif (ganjil 1, genap 5) → 0', () => {
    expect(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0)
  })

  it('seluruh jawaban netral (3) → 50', () => {
    expect(susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3])).toBe(50)
  })

  it('item positif dan negatif dibalik arahnya', () => {
    // q1 (positif) turun → skor turun
    const a = susScore([5, 3, 3, 3, 3, 3, 3, 3, 3, 3])
    const b = susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3])
    expect(a).toBeGreaterThan(b)
    // q2 (negatif) naik → skor turun
    const c = susScore([3, 5, 3, 3, 3, 3, 3, 3, 3, 3])
    expect(c).toBeLessThan(b)
  })

  it('melempar galat bila jumlah jawaban salah', () => {
    expect(() => susScore([5, 5, 5])).toThrow()
  })

  it('menjepit nilai di luar 1–5 sebelum menghitung', () => {
    expect(susScore([9, -3, 9, -3, 9, -3, 9, -3, 9, -3])).toBe(100)
  })

  it('straight-lining terdeteksi sebagai 50, bukan skor sempurna', () => {
    expect(susScore(Array(10).fill(5))).toBe(50)
    expect(susScore(Array(10).fill(1))).toBe(50)
  })
})

describe('isCompleteSus / toSusAnswers', () => {
  it('menolak form yang belum lengkap (0 = belum dipilih)', () => {
    expect(isCompleteSus([5, 5, 5, 5, 5, 5, 5, 5, 5, 0])).toBe(false)
    expect(isCompleteSus(Array(9).fill(5))).toBe(false)
  })

  it('menerima 10 jawaban valid', () => {
    expect(isCompleteSus(Array(10).fill(4))).toBe(true)
    expect(toSusAnswers(Array(10).fill(4))).toHaveLength(10)
  })

  it('menolak nilai di luar 1–5', () => {
    expect(isCompleteSus([6, 5, 5, 5, 5, 5, 5, 5, 5, 5])).toBe(false)
  })
})
