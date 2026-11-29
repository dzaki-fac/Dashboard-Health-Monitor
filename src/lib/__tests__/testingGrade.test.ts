import { describe, expect, it } from 'vitest'
import { parseNumeric, gradeTask, filterMatches, isAnswerFilled } from '../testingGrade'

describe('parseNumeric — gaya Indonesia dan internasional', () => {
  it('menerima angka polos', () => {
    expect(parseNumeric('5284')).toBe(5284)
    expect(parseNumeric(' 56 ')).toBe(56)
  })

  it('menerima pemisah ribuan titik gaya Indonesia', () => {
    expect(parseNumeric('5.284')).toBe(5284)
    expect(parseNumeric('1.234.567')).toBe(1234567)
  })

  it('menerima koma dan titik sebagai desimal', () => {
    expect(parseNumeric('9,5')).toBe(9.5)
    expect(parseNumeric('9.46')).toBe(9.46)
    expect(parseNumeric('3,46')).toBe(3.46)
  })

  it('menerima desimal dengan pemisah ribuan', () => {
    expect(parseNumeric('5.284,7')).toBe(5284.7)
  })

  it('mengabaikan simbol persen dan spasi', () => {
    expect(parseNumeric('90,5%')).toBe(90.5)
    expect(parseNumeric(' 3,5 % ')).toBe(3.5)
  })

  it('mengembalikan null untuk masukan tidak valid', () => {
    expect(parseNumeric('')).toBeNull()
    expect(parseNumeric('garut')).toBeNull()
    expect(parseNumeric('abc123')).toBeNull()
  })

  it('menerima nilai negatif', () => {
    expect(parseNumeric('-2,4')).toBe(-2.4)
  })
})

describe('gradeTask — T1/T3 wilayah & unit', () => {
  it('menilai benar bila wilayah dan nilai cocok', () => {
    const g = gradeTask('T1', { wilayah: '3201', nilai: 5284 }, { wilayah: '3201', nilai: 5284 })
    expect(g.correct).toBe(true)
  })

  it('menolak wilayah Kabupaten vs Kota yang tertukar', () => {
    const g = gradeTask('T3', { wilayah: '3272', nilai: 3635 }, { wilayah: '3202', nilai: 3635 })
    expect(g.correct).toBe(false)
    expect(g.matched.wilayah).toBe(false)
    expect(g.matched.nilai).toBe(true)
  })

  it('menolak nilai jauh berbeda', () => {
    const g = gradeTask('T1', { wilayah: '3201', nilai: 220 }, { wilayah: '3201', nilai: 5284 })
    expect(g.correct).toBe(false)
    expect(g.matched.nilai).toBe(false)
  })

  it('menerima pembulatan tampilan (toleransi 0,5 unit)', () => {
    const g = gradeTask('T1', { wilayah: '3201', nilai: 5284.4 }, { wilayah: '3201', nilai: 5284 })
    expect(g.correct).toBe(true)
  })
})

describe('gradeTask — T2 tahun & unit', () => {
  it('benar untuk 2023 · 56', () => {
    expect(gradeTask('T2', { tahun: 2023, nilai: 56 }, { tahun: 2023, nilai: 56 }).correct).toBe(true)
  })

  it('salah bila tahun benar tetapi nilai salah', () => {
    const g = gradeTask('T2', { tahun: 2023, nilai: 283 }, { tahun: 2023, nilai: 56 })
    expect(g.correct).toBe(false)
  })
})

describe('gradeTask — T4/T5 persentase dengan toleransi tampilan', () => {
  const truthT4 = { pctA: 9.4595, pctB: 90.5405 }

  it('menerima nilai tampilan 1 desimal (9,5 / 90,5)', () => {
    expect(gradeTask('T4', { pctA: 9.5, pctB: 90.5 }, truthT4).correct).toBe(true)
  })

  it('menerima nilai mentah (9,46 / 90,54)', () => {
    expect(gradeTask('T4', { pctA: 9.46, pctB: 90.54 }, truthT4).correct).toBe(true)
  })

  it('menolak nilai komposisi dengan Posyandu (0,16 / 1,53)', () => {
    expect(gradeTask('T4', { pctA: 0.16, pctB: 1.53 }, truthT4).correct).toBe(false)
  })

  it('menolak bila hanya satu persentase benar', () => {
    const g = gradeTask('T4', { pctA: 9.5, pctB: 1.5 }, truthT4)
    expect(g.correct).toBe(false)
    expect(g.matched.pctA).toBe(true)
    expect(g.matched.pctB).toBe(false)
  })

  it('T5 menerima 3,5 maupun 3,46', () => {
    expect(gradeTask('T5', { pct: 3.5 }, { pct: 3.4648 }).correct).toBe(true)
    expect(gradeTask('T5', { pct: 3.46 }, { pct: 3.4648 }).correct).toBe(true)
    expect(gradeTask('T5', { pct: 35 }, { pct: 3.4648 }).correct).toBe(false)
  })

  it('T6 butuh jenis, tahun, dan jumlah yang tepat', () => {
    const truth = { jenis: 'POSYANDU', tahun: 2019, nilai: 27 }
    expect(gradeTask('T6', { jenis: 'POSYANDU', tahun: 2019, nilai: 27 }, truth).correct).toBe(true)
    // toleransi unit ±0,5 seperti task lain
    expect(gradeTask('T6', { jenis: 'POSYANDU', tahun: 2019, nilai: 27.4 }, truth).correct).toBe(
      true,
    )
    expect(gradeTask('T6', { jenis: 'POSYANDU', tahun: 2019, nilai: 28 }, truth).correct).toBe(false)
    expect(gradeTask('T6', { jenis: 'PUSKESMAS', tahun: 2019, nilai: 27 }, truth).correct).toBe(
      false,
    )
    expect(gradeTask('T6', { jenis: 'POSYANDU', tahun: 2020, nilai: 27 }, truth).correct).toBe(false)
  })

  it('T6 menyebut bagian mana yang salah', () => {
    const truth = { jenis: 'POSYANDU', tahun: 2019, nilai: 27 }
    const r = gradeTask('T6', { jenis: 'PUSKESMAS', tahun: 2019, nilai: 27 }, truth)
    expect(r.correct).toBe(false)
    expect(r.reason).toContain('jenis fasilitas')
    expect(r.reason).not.toContain('tahun')
  })
})

describe('filterMatches — syarat filter task', () => {
  const base = { tahun: 2024, jenis: 'SEMUA', kabupaten: 'SEMUA' }

  it('task tanpa syarat selalu lolos', () => {
    expect(filterMatches('T1', { tahun: 2022, jenis: 'PUSKESMAS', kabupaten: '3205' })).toBe(true)
    expect(filterMatches('T2', { ...base, tahun: 2018 })).toBe(true)
  })

  it('T4 wajib tahun 2022 + Kabupaten Garut + semua jenis', () => {
    expect(filterMatches('T4', { tahun: 2022, jenis: 'SEMUA', kabupaten: '3205' })).toBe(true)
    expect(filterMatches('T4', base)).toBe(false)
    expect(filterMatches('T4', { tahun: 2022, jenis: 'SEMUA', kabupaten: '3273' })).toBe(false)
    // jenis dipersempit membuat komposisi 100% satu jenis — bukan jawaban soal
    expect(filterMatches('T4', { tahun: 2022, jenis: 'PUSKESMAS', kabupaten: '3205' })).toBe(false)
  })

  it('T5 wajib filter default (lupa reset terdeteksi)', () => {
    expect(filterMatches('T5', base)).toBe(true)
    expect(filterMatches('T5', { tahun: 2022, jenis: 'SEMUA', kabupaten: '3205' })).toBe(false)
    expect(filterMatches('T5', { tahun: 2024, jenis: 'PUSKESMAS', kabupaten: 'SEMUA' })).toBe(false)
  })
})

describe('isAnswerFilled — form tidak bisa dikirim kosong', () => {
  it('T1/T3 butuh wilayah dan nilai', () => {
    expect(isAnswerFilled('T1', { wilayah: '3201' })).toBe(false)
    expect(isAnswerFilled('T1', { wilayah: '3201', nilai: 5284 })).toBe(true)
  })

  it('T2 butuh tahun dan nilai', () => {
    expect(isAnswerFilled('T2', { tahun: 2023 })).toBe(false)
    expect(isAnswerFilled('T2', { tahun: 2023, nilai: 56 })).toBe(true)
  })

  it('T4 butuh dua persentase, T5 satu', () => {
    expect(isAnswerFilled('T4', { pctA: 9.5 })).toBe(false)
    expect(isAnswerFilled('T4', { pctA: 9.5, pctB: 90.5 })).toBe(true)
    expect(isAnswerFilled('T5', { pct: 3.5 })).toBe(true)
  })

  it('T6 butuh jenis, tahun, dan jumlah sekaligus', () => {
    expect(isAnswerFilled('T6', { jenis: 'POSYANDU' })).toBe(false)
    expect(isAnswerFilled('T6', { jenis: 'POSYANDU', tahun: 2019 })).toBe(false)
    expect(isAnswerFilled('T6', { jenis: 'POSYANDU', tahun: 2019, nilai: 27 })).toBe(true)
  })
})
