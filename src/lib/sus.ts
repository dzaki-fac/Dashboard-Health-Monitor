import type { SusAnswers } from '../types/testing'

/**
 * 10 pernyataan baku System Usability Scale (Brooke, 1986) yang diadaptasi ke
 * konteks dashboard — verbatim dari spesifikasi praktikum.
 */
export const SUS_ITEMS: string[] = [
  'Saya rasa saya akan sering menggunakan dashboard ini.',
  'Saya merasa dashboard ini terlalu rumit.',
  'Saya rasa dashboard ini mudah untuk digunakan.',
  'Saya rasa saya akan membutuhkan bantuan dari orang teknis untuk dapat menggunakan dashboard ini.',
  'Saya menemukan berbagai fungsi pada dashboard ini yang terintegrasi dengan baik.',
  'Saya rasa dashboard ini memiliki banyak inkonsistensi.',
  'Saya membayangkan bahwa kebanyakan orang akan belajar menggunakan dashboard ini dengan sangat cepat.',
  'Saya merasa dashboard ini sangat tidak praktis saat digunakan.',
  'Saya merasa sangat percaya diri saat menggunakan dashboard ini.',
  'Saya perlu belajar banyak hal sebelum dapat menggunakan dashboard ini.',
]

export const SUS_MIN_SCORE = 75

/** label skala Likert */
export const LIKERT_LABELS: Record<number, string> = {
  1: 'Sangat tidak setuju',
  2: 'Tidak setuju',
  3: 'Netral',
  4: 'Setuju',
  5: 'Sangat setuju',
}

/**
 * Skor SUS 0–100.
 * Item ganjil (1,3,5,7,9): Input − 1 · Item genap (2,4,6,8,10): 5 − Input,
 * lalu dijumlahkan dan dikali 2,5.
 */
export function susScore(answers: number[]): number {
  if (answers.length !== SUS_ITEMS.length) {
    throw new Error(`SUS membutuhkan ${SUS_ITEMS.length} jawaban, diterima ${answers.length}`)
  }
  let total = 0
  answers.forEach((raw, i) => {
    const value = Math.min(5, Math.max(1, Math.round(raw)))
    total += i % 2 === 0 ? value - 1 : 5 - value
  })
  return total * 2.5
}

export function isCompleteSus(answers: number[]): boolean {
  return answers.length === SUS_ITEMS.length && answers.every((a) => a >= 1 && a <= 5)
}

/** pastikan tuple 10 angka bertipe SusAnswers */
export function toSusAnswers(answers: number[]): SusAnswers {
  if (!isCompleteSus(answers)) throw new Error('Jawaban SUS belum lengkap')
  return answers as SusAnswers
}
