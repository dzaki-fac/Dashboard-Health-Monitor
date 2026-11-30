import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Row } from '../types'
import {
  computeGroundTruth,
  regionOptions,
  ambiguousRegions,
  yearOptions,
  TASKS,
  TARGET_SEC,
  TASK_COUNT,
} from '../lib/testingTasks'
import { gradeTask, isAnswerFilled, filterMatches } from '../lib/testingGrade'
import {
  chartError,
  classifyClick,
  describeRequiredFilter,
  describeSnapshot,
  filterError,
  type ChartId,
} from '../lib/testingErrors'
import { susScore, toSusAnswers, isCompleteSus } from '../lib/sus'
import { insertSession } from '../lib/testingStore'
import { CONSENT_VERSION } from '../lib/testingConsent'
import { clearDraft, readDraft, writeDraft, type TestingDraft } from '../lib/testingDraft'
import { DEFAULT_FILTERS, type Filters } from './useFilters'
import type {
  SubmitFilterSnapshot,
  TaskAnswer,
  TaskError,
  TaskGroundTruth,
  TaskResult,
  TestingSession,
} from '../types/testing'

export type TestingStep = 'identity' | 'intro' | 'task' | 'sus' | 'done'

function newId(): string {
  const t = Date.now()
  const rand = Math.random().toString(36).slice(2, 6)
  return `sp_${t}_${rand}`
}

interface Boot {
  step: TestingStep
  nama: string
  nim: string
  startedAt: string
  /** ISO waktu centang persetujuan (null = belum dicentang) */
  consentAt: string | null
  taskIndex: number
  results: TaskResult[]
  susAnswers: number[]
  interruptions: number
  /** pesan untuk responden bila sesi lama dilanjutkan */
  notice: string | null
}

const EMPTY_BOOT: Boot = {
  step: 'identity',
  nama: '',
  nim: '',
  startedAt: new Date().toISOString(),
  consentAt: null,
  taskIndex: 0,
  results: [],
  susAnswers: Array(10).fill(0),
  interruptions: 0,
  notice: null,
}

/**
 * Bangun state awal dari draft yang tersimpan (bila ada).
 *
 * Bila responden menutup/refresh tab saat timer berjalan, task itu dianggap
 * terputus (`interrupted`, tidak dihitung sukses) dan sesi dilanjutkan pada
 * task berikutnya, persis aturan yang tertulis di layar pengantar.
 */
function readBoot(): Boot {
  const d = readDraft()
  if (!d) return EMPTY_BOOT

  const results = [...d.results]
  const interruptedNow = d.phase === 'task' && d.wasRunning
  let taskIndex = d.taskIndex

  if (interruptedNow && results.length < TASKS.length) {
    const task = TASKS[Math.min(d.taskIndex, TASKS.length - 1)]
    results.push({
      taskNo: task.taskNo,
      taskId: task.id,
      answer: {},
      groundTruth: {} as TaskGroundTruth,
      durationSec: 0,
      // task terputus tidak boleh dihitung "memenuhi target" hanya karena
      // durasinya 0 detik
      withinTarget: false,
      isSuccess: false,
      gaveUp: false,
      errorCount: null,
      interrupted: true,
    })
    taskIndex = Math.min(taskIndex + 1, TASKS.length - 1)
  }

  // pengaman: sesi dengan lebih dari 6 task akan ditolak RLS saat insert
  const capped = results.slice(0, TASKS.length)
  const finishedTasks = capped.length >= TASKS.length
  const nextIndex = Math.min(taskIndex, TASKS.length - 1)
  return {
    // draft yang tertinggal di layar pengantar dilanjutkan ke pengantar, bukan
    // langsung melewati peraturan pengujian
    step: finishedTasks ? 'sus' : d.phase === 'intro' ? 'intro' : 'task',
    nama: d.nama,
    nim: d.nim,
    startedAt: d.startedAt,
    consentAt: d.consentAt ?? null,
    taskIndex: finishedTasks ? TASKS.length - 1 : nextIndex,
    results: capped,
    susAnswers: d.susAnswers?.length === 10 ? d.susAnswers : Array(10).fill(0),
    interruptions: (d.interruptions ?? 0) + (interruptedNow ? 1 : 0),
    notice: interruptedNow
      ? `Task ${capped[capped.length - 1]?.taskNo ?? ''} sebelumnya terputus karena halaman di-refresh.`
      : 'Sesi sebelumnya dilanjutkan dari penyimpanan browser.',
  }
}

/**
 * State satu sesi pengujian: identitas → pengantar → 6 task → SUS → selesai.
 * Timer memakai `performance.now()` (monotonic) sehingga perubahan jam sistem
 * tidak mempengaruhi durasi. Progres disimpan di localStorage sehingga refresh
 * tidak membuang seluruh sesi.
 *
 * `resetFilters` dipanggil saat task tanpa syarat filter dimulai, supaya setiap
 * task berangkat dari tampilan netral. Tanpa ini, klik peta di T1 membuat
 * peringkat wilayah di T3 hanya menampilkan satu wilayah, sehingga responden
 * dihukum oleh state task sebelumnya, bukan oleh pemahamannya.
 */
export function useTestingSession(
  rows: Row[],
  filters: Filters,
  resetFilters: () => void,
) {
  const boot = useMemo(() => readBoot(), [])

  const [step, setStep] = useState<TestingStep>(boot.step)
  const [nama, setNama] = useState(boot.nama)
  const [nim, setNim] = useState(boot.nim)
  const [taskIndex, setTaskIndex] = useState(boot.taskIndex)
  /**
   * Waktu mulai (epoch ms) sebagai state agar komponen timer bisa menghitung
   * sendiri. Tick timer TIDAK disimpan di hook: kalau `elapsed` jadi state di
   * sini, seluruh halaman (6 chart + peta Leaflet) ikut render 10×/detik dan
   * time-on-task yang sedang diukur justru terdistorsi oleh UI yang tersendat.
   */
  const [startMs, setStartMs] = useState<number | null>(null)
  const [answer, setAnswer] = useState<TaskAnswer>({})
  const [results, setResults] = useState<TaskResult[]>(boot.results)
  const [susAnswers, setSusAnswers] = useState<number[]>(boot.susAnswers)
  const [startedAt, setStartedAt] = useState<string>(boot.startedAt)
  /**
   * Waktu centang pernyataan kesediaan. Disimpan terpisah dari `startedAt`
   * karena persetujuan bisa sudah diberikan di layar pengantar sebelum task
   * pertama berjalan.
   */
  const [consentAt, setConsentAt] = useState<string | null>(boot.consentAt)
  const consent = consentAt !== null
  const [interruptions, setInterruptions] = useState(boot.interruptions)
  const [notice, setNotice] = useState<string | null>(boot.notice)
  /**
   * Hitungan klik & salah klik pada task yang sedang berjalan. Disimpan di ref,
   * bukan state: setiap klik pada kartu diagram cukup dicatat tanpa memicu
   * render ulang seluruh halaman (peta Leaflet + enam chart).
   */
  const clickLog = useRef<{ clicks: number; errors: TaskError[] }>({ clicks: 0, errors: [] })
  const [clickSummary, setClickSummary] = useState({ clicks: 0, errors: 0 })
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'local'>('idle')
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [finalSession, setFinalSession] = useState<TestingSession | null>(null)

  const truth = useMemo(() => computeGroundTruth(rows), [rows])
  const regions = useMemo(() => regionOptions(rows), [rows])
  const years = useMemo(() => yearOptions(rows), [rows])
  const ambiguous = useMemo(() => ambiguousRegions(rows), [rows])

  const currentTask = TASKS[Math.min(taskIndex, TASKS.length - 1)]
  const totalTasks = TASK_COUNT
  /** timer berjalan selama ada waktu mulai yang tercatat */
  const running = startMs !== null

  const snapshot: SubmitFilterSnapshot = useMemo(
    () => ({ tahun: filters.tahun, jenis: filters.jenis, kabupaten: filters.kabupaten }),
    [filters.tahun, filters.jenis, filters.kabupaten],
  )

  /** simpan draft setiap state penting berubah */
  useEffect(() => {
    if (step !== 'intro' && step !== 'task' && step !== 'sus') return
    if (nama.trim() === '' || nim.trim() === '') return
    const draft: TestingDraft = {
      nama: nama.trim(),
      nim: nim.trim(),
      startedAt,
      consentAt,
      taskIndex,
      results,
      susAnswers,
      phase: step === 'sus' ? 'sus' : step === 'intro' ? 'intro' : 'task',
      wasRunning: running,
      interruptions,
      updatedAt: new Date().toISOString(),
    }
    writeDraft(draft)
  }, [step, nama, nim, startedAt, consentAt, taskIndex, results, susAnswers, running, interruptions])

  /**
   * Jalankan timer task. `Date.now()` cukup karena hanya selisih pendek yang
   * diukur, dan semua tugas tetap mendapat angka konsisten saat Kirim.
   */
  const startTask = useCallback(() => {
    setStartMs(Date.now())
  }, [])

  const resetTaskState = useCallback(() => {
    setStartMs(null)
    setAnswer({})
    clickLog.current = { clicks: 0, errors: [] }
    setClickSummary({ clicks: 0, errors: 0 })
  }, [])

  /**
   * Catat klik pada kartu diagram. Hanya dihitung saat timer berjalan, jadi
   * kegiatan membaca soal sebelum Mulai tidak ikut terhitung.
   *
   * Klik yang benar cukup menambah counter di ref. State hanya diperbarui saat
   * jumlah salah klik berubah, supaya interaksi normal dengan chart tidak
   * memicu render ulang peta + enam chart di setiap klik.
   */
  const registerChartClick = useCallback(
    (chart: ChartId) => {
      if (!running) return
      const taskId = currentTask.id
      clickLog.current.clicks += 1
      if (classifyClick(taskId, chart) === 'wrong') {
        clickLog.current.errors.push(chartError(taskId, chart))
        setClickSummary({
          clicks: clickLog.current.clicks,
          errors: clickLog.current.errors.length,
        })
      }
    },
    [currentTask, running],
  )

  const buildResult = useCallback(
    (opts: { gaveUp: boolean }): TaskResult => {
      const taskId = currentTask.id
      const durationSec = startMs === null ? 0 : (Date.now() - startMs) / 1000
      const groundTruth: TaskGroundTruth = truth[taskId]
      const grade = opts.gaveUp ? undefined : gradeTask(taskId, answer, groundTruth)
      const events = [...clickLog.current.errors]
      // syarat filter bersifat anjuran: submit tidak diblokir, tetapi filter yang
      // tidak sesuai soal dihitung sebagai satu kesalahan.
      if (!opts.gaveUp && !filterMatches(taskId, snapshot)) {
        events.push(
          filterError(
            `seharusnya ${describeRequiredFilter(taskId)}, terpasang ${describeSnapshot(snapshot)}`,
          ),
        )
      }
      return {
        taskNo: currentTask.taskNo,
        taskId,
        answer,
        groundTruth,
        durationSec: Math.round(durationSec * 10) / 10,
        withinTarget: durationSec <= TARGET_SEC,
        isSuccess: opts.gaveUp ? false : (grade?.correct ?? false),
        gaveUp: opts.gaveUp,
        errorCount: events.length,
        errorEvents: events,
        chartClicks: clickLog.current.clicks,
        grade,
        filterSnapshot: snapshot,
      }
    },
    [answer, currentTask, snapshot, startMs, truth],
  )

  const advance = useCallback(() => {
    resetTaskState()
    // task berikutnya tanpa syarat filter dimulai dari tampilan netral
    const next = TASKS[taskIndex + 1]
    if (next && !next.requiresFilter) resetFilters()
    if (taskIndex + 1 >= totalTasks) {
      setStep('sus')
    } else {
      setTaskIndex((i) => i + 1)
    }
  }, [resetTaskState, resetFilters, taskIndex, totalTasks])

  /** Kirim: hanya bila timer berjalan dan jawaban cukup terisi */
  const submitAnswer = useCallback(() => {
    if (!running) return
    if (!isAnswerFilled(currentTask.id, answer)) return
    const result = buildResult({ gaveUp: false })
    setResults((prev) => [...prev, result])
    setNotice(null)
    advance()
  }, [advance, answer, buildResult, currentTask, running])

  /** Menyerah: boleh, tidak ada sanksi nilai */
  const giveUp = useCallback(() => {
    if (!running) return
    const result = buildResult({ gaveUp: true })
    setResults((prev) => [...prev, result])
    setNotice(null)
    advance()
  }, [advance, buildResult, running])

  /* ------------------------------- SUS ------------------------------- */

  const setSusAnswer = useCallback(
    (index: number, value: number) =>
      setSusAnswers((prev) => prev.map((v, i) => (i === index ? value : v))),
    [],
  )

  const submitSus = useCallback(async () => {
    if (!isCompleteSus(susAnswers)) return
    const completedAt = new Date().toISOString()
    const score = susScore(susAnswers)
    const session: TestingSession = {
      id: newId(),
      respondentNama: nama.trim(),
      respondentNim: nim.trim(),
      startedAt,
      completedAt,
      consentAt,
      consentVersion: consentAt ? CONSENT_VERSION : null,
      tasks: results,
      susAnswers: toSusAnswers(susAnswers),
      susScore: score,
      completionRate:
        results.length === 0 ? 0 : results.filter((r) => r.isSuccess).length / results.length,
      meanDuration:
        results.length === 0 ? 0 : results.reduce((a, r) => a + r.durationSec, 0) / results.length,
      appVersion: '0.0.0',
      userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent,
      interruptions,
    }
    setSaveState('saving')
    const res = await insertSession(session)
    setSaveState(res.saved ? 'saved' : 'local')
    setSaveMessage(res.message ?? null)
    setFinalSession(session)
    setStep('done')
    clearDraft()
  }, [nama, nim, results, startedAt, consentAt, susAnswers, interruptions])

  /* ------------------------------ guard ------------------------------ */

  const startSession = useCallback(() => {
    // NIM wajib 14 digit angka; komponen form juga menegakkan ini, guard di
    // sini menjaga jalur lain (mis. draft lama dengan NIM pendek).
    if (nama.trim() === '' || !/^\d{14}$/.test(nim.trim())) return
    setStartedAt(new Date().toISOString())
    setInterruptions(0)
    setNotice(null)
    setStep('intro')
  }, [nama, nim])

  /**
   * Centang/lepas pernyataan kesediaan. Waktu dicatat saat pertama kali
   * dicentang; melepas centang menghapusnya supaya tidak ada catatan
   * persetujuan untuk responden yang membatalkan.
   */
  const setConsent = useCallback((checked: boolean) => {
    setConsentAt(checked ? new Date().toISOString() : null)
  }, [])

  const beginTasks = useCallback(() => {
    // pengaman: jangan biarkan task berjalan tanpa catatan persetujuan
    if (consentAt === null) return
    // `startedAt` dicatat di sini, bukan saat masuk layar pengantar: tugas baru
    // benar-benar dimulai setelah Mulai, sehingga waktu persetujuan selalu
    // mendahului pengumpulan data dan durasi sesi tidak memuat waktu membaca.
    setStartedAt(new Date().toISOString())
    setStep('task')
    setTaskIndex(0)
    setResults([])
    setSusAnswers(Array(10).fill(0))
    resetTaskState()
    resetFilters()
    clearDraft()
  }, [consentAt, resetTaskState, resetFilters])

  /** buang draft lama dan mulai dari form identitas */
  const discardAndRestart = useCallback(() => {
    clearDraft()
    setStep('identity')
    setNama('')
    setNim('')
    setTaskIndex(0)
    setResults([])
    setSusAnswers(Array(10).fill(0))
    setInterruptions(0)
    setNotice(null)
    setStartedAt(new Date().toISOString())
    setConsentAt(null)
    setStartMs(null)
    setAnswer({})
    setFinalSession(null)
    setSaveState('idle')
    setSaveMessage(null)
  }, [])

  /**
   * Task boleh dikirim selama jawabannya cukup terisi. Syarat filter TIDAK
   * lagi menahan tombol Kirim: responden yang lupa memasang filter tetap bisa
   * mengirim dan jawabannya dinilai salah, sesuai permintaan pemilik proyek.
   */
  const canSubmit = isAnswerFilled(currentTask.id, answer)
  return {
    // state
    step,
    nama,
    nim,
    setNama,
    setNim,
    taskIndex,
    currentTask,
    totalTasks,
    running,
    /** epoch ms saat timer task dimulai; null = idle */
    startMs,
    answer,
    setAnswer,
    results,
    susAnswers,
    setSusAnswer,
    saveState,
    saveMessage,
    finalSession,
    truth,
    regions,
    years,
    ambiguous,
    notice,
    interruptions,
    /** true bila pernyataan kesediaan sudah dicentang */
    consent,
    /** ISO waktu centang persetujuan; null = belum dicentang */
    consentAt,
    /** ringkasan klik & salah klik pada task berjalan (untuk indikator di panel) */
    clickSummary,
    // aksi
    startSession,
    setConsent,
    beginTasks,
    startTask,
    registerChartClick,
    submitAnswer,
    giveUp,
    submitSus,
    discardAndRestart,
    // turunan
    canSubmit,
    TARGET_SEC: TARGET_SEC,
    DEFAULT_FILTERS,
  }
}
