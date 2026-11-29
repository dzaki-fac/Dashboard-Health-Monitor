import { useEffect, useState } from 'react'
import { Play, Send, Flag, Timer } from 'lucide-react'
import { SearchSelect, type SearchOption } from './SearchSelect'
import { parseNumeric } from '../../lib/testingGrade'
import { JENIS_FASKES, JENIS_LABEL } from '../../types'
import type { TaskAnswer, TestingTask } from '../../types/testing'

function formatClock(sec: number): string {
  const s = Math.max(0, sec)
  return `${String(Math.floor(s)).padStart(2, '0')},${String(Math.floor((s % 1) * 10))}`
}

/**
 * Jam task. Tick hanya hidup di komponen ini, bukan di halaman pengujian:
 * kalau waktu jadi state di hook sesi, seluruh halaman (peta Leaflet + enam
 * chart) ikut render 10×/detik dan time-on-task yang sedang diukur justru
 * melambat karena UI-nya tersendat.
 *
 * Komponen ini diberi `key` per task oleh pemanggil, sehingga `elapsed` selalu
 * mulai dari nol saat task berganti dan tidak perlu di-reset lewat effect.
 */
function TaskClock({ startMs, targetSec }: { startMs: number | null; targetSec: number }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (startMs === null) return
    const id = window.setInterval(() => {
      setElapsed((Date.now() - startMs) / 1000)
    }, 100)
    return () => window.clearInterval(id)
  }, [startMs])

  const shown = startMs === null ? 0 : elapsed
  const overTarget = shown > targetSec

  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums ${
        startMs === null
          ? 'bg-slate-100 text-slate-400'
          : overTarget
            ? 'bg-red-50 text-red-600'
            : 'bg-green-50 text-green-700'
      }`}
      aria-label={`Timer ${shown.toFixed(1)} detik`}
    >
      <Timer className="h-4 w-4" />
      {formatClock(shown)}
      <span className="text-[10px] font-normal text-slate-500">s / target {targetSec}</span>
    </div>
  )
}

function NumberField({
  value,
  onChange,
  placeholder,
  suffix,
  disabled,
}: {
  value?: number
  onChange: (v: number | undefined) => void
  placeholder?: string
  suffix?: string
  disabled?: boolean
}) {
  const [raw, setRaw] = useState(
    value === undefined ? '' : String(value).replace('.', ','),
  )
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="decimal"
        disabled={disabled}
        value={raw}
        placeholder={placeholder}
        onChange={(e) => {
          setRaw(e.target.value)
          const n = parseNumeric(e.target.value)
          onChange(n ?? undefined)
        }}
        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums outline-none focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-slate-100"
      />
      {suffix && (
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">
          {suffix}
        </span>
      )}
    </div>
  )
}

/**
 * Panel uji di bawah navbar: soal, isi jawaban, Mulai, Kirim, Menyerah.
 * Timer tidak berjalan sampai responden menekan Mulai.
 */
export function TaskPanel({
  task,
  index,
  total,
  running,
  startMs,
  answer,
  setAnswer,
  canSubmit,
  regions,
  years,
  ambiguous,
  targetSec,
  clickErrors = 0,
  onSubmit,
  onGiveUp,
  onStart,
}: {
  task: TestingTask
  index: number
  total: number
  running: boolean
  /** epoch ms saat timer dimulai; null = belum dimulai */
  startMs: number | null
  answer: TaskAnswer
  setAnswer: (a: TaskAnswer) => void
  canSubmit: boolean
  regions: { value: string; label: string; nilai2024: number | null }[]
  years: number[]
  ambiguous: Set<number>
  targetSec: number
  /** jumlah klik pada diagram yang tidak sesuai soal pada task ini */
  clickErrors?: number
  onSubmit: () => void
  onGiveUp: () => void
  onStart: () => void
}) {
  const set = (patch: Partial<TaskAnswer>) => setAnswer({ ...answer, ...patch })

  const regionOpts: SearchOption[] = regions.map((r) => {
    const kode = Number(r.value)
    const isKota = r.label.toUpperCase().startsWith('KOTA')
    return {
      value: r.value,
      label: r.label,
      kind: isKota ? 'kota' : 'kabupaten',
      warn: ambiguous.has(kode),
    } as SearchOption
  })

  const yearOpts: SearchOption[] = years.map((y) => ({ value: String(y), label: String(y) }))

  const jenisOpts: SearchOption[] = JENIS_FASKES.map((j) => ({
    value: j,
    label: JENIS_LABEL[j] ?? j,
  }))

  const showRegionSelect =
    task.kind !== 'year+number' &&
    task.kind !== 'twoPercents' &&
    task.kind !== 'onePercent' &&
    task.kind !== 'jenis+year+number'
  const showYearSelect = task.kind === 'year+number' || task.kind === 'jenis+year+number'
  const showJenisSelect = task.kind === 'jenis+year+number'
  const showUnitField =
    task.kind === 'map+region+number' ||
    task.kind === 'year+number' ||
    task.kind === 'region+number' ||
    task.kind === 'jenis+year+number'
  const showTwoPct = task.kind === 'twoPercents'
  const showOnePct = task.kind === 'onePercent'

  const selectedRegion = regions.find((r) => r.value === answer.wilayah)
  const duplicateWarning =
    selectedRegion !== undefined &&
    ambiguous.has(Number(selectedRegion.value)) &&
    selectedRegion.label.toUpperCase().startsWith('KABUPATEN')
      ? `Ada Kabupaten dan Kota ${selectedRegion.label.replace(/^KABUPATEN\s+/i, '')}. Pastikan yang dipilih sesuai soal.`
      : null

  return (
    <div className="rounded-xl border-2 border-brand-200 bg-white p-3.5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-700">
            Task {index + 1} dari {total} · {task.label}
          </p>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-700">{task.prompt}</p>
        </div>
        <TaskClock key={`${task.id}-clock`} startMs={startMs} targetSec={targetSec} />
      </div>

      {!running && (
        <p className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-500">
          Diagram baru ditampilkan setelah Anda menekan Mulai. Baca soal di atas dulu, timer
          belum berjalan.
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-end gap-2">
        {showJenisSelect && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium text-slate-500">Jenis fasilitas</span>
            <div className="w-52">
              <SearchSelect
                options={jenisOpts}
                value={answer.jenis}
                onChange={(v) => set({ jenis: v })}
                disabled={!running}
                placeholder="Pilih jenis"
              />
            </div>
          </label>
        )}

        {showYearSelect && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium text-slate-500">Tahun</span>
            <div className="w-28">
              <SearchSelect
                options={yearOpts}
                value={answer.tahun === undefined ? undefined : String(answer.tahun)}
                onChange={(v) => set({ tahun: Number(v) })}
                disabled={!running}
                placeholder="Pilih tahun"
              />
            </div>
          </label>
        )}

        {showRegionSelect && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium text-slate-500">Wilayah</span>
            <div className="w-64">
              <SearchSelect
                options={regionOpts}
                value={answer.wilayah}
                onChange={(v) => set({ wilayah: v })}
                disabled={!running}
                placeholder="Pilih wilayah"
              />
            </div>
          </label>
        )}

        {showUnitField && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium text-slate-500">
              {task.kind === 'jenis+year+number' ? 'Jumlah sel' : 'Nilai (unit)'}
            </span>
            <div className="w-36">
              <NumberField
                key={`${task.id}-nilai`}
                value={answer.nilai}
                onChange={(v) => set({ nilai: v })}
                disabled={!running}
                placeholder={task.kind === 'jenis+year+number' ? 'mis. 27' : 'mis. 1000'}
              />
            </div>
          </label>
        )}

        {showTwoPct && (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-medium text-slate-500">RS Umum (%)</span>
              <div className="w-28">
                <NumberField
                  key={`${task.id}-pctA`}
                  value={answer.pctA}
                  onChange={(v) => set({ pctA: v })}
                  disabled={!running}
                  placeholder="mis. 11,1"
                  suffix="%"
                />
              </div>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-medium text-slate-500">Puskesmas (%)</span>
              <div className="w-28">
                <NumberField
                  key={`${task.id}-pctB`}
                  value={answer.pctB}
                  onChange={(v) => set({ pctB: v })}
                  disabled={!running}
                  placeholder="mis. 88,9"
                  suffix="%"
                />
              </div>
            </label>
          </>
        )}

        {showOnePct && (
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-medium text-slate-500">Pertumbuhan (%)</span>
            <div className="w-28">
              <NumberField
                key={`${task.id}-pct`}
                value={answer.pct}
                onChange={(v) => set({ pct: v })}
                disabled={!running}
                placeholder="mis. 1,5"
                suffix="%"
              />
            </div>
          </label>
        )}

        <div className="ml-auto flex items-end gap-1.5 pb-0.5">
          {!running && (
            <button
              type="button"
              onClick={onStart}
              className="flex items-center gap-1.5 rounded-md bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-800"
            >
              <Play className="h-3.5 w-3.5" /> Mulai
            </button>
          )}
          {running && (
            <>
              <button
                type="button"
                onClick={onGiveUp}
                className="flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
              >
                <Flag className="h-3.5 w-3.5" /> Menyerah
              </button>
              <button
                type="button"
                onClick={onSubmit}
                disabled={!canSubmit}
                title={
                  canSubmit ? 'Kirim jawaban dan lanjut' : 'Isi jawaban terlebih dahulu'
                }
                className="flex items-center gap-1.5 rounded-md bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                <Send className="h-3.5 w-3.5" /> Kirim
              </button>
            </>
          )}
        </div>
      </div>

      {duplicateWarning && (
        <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
          ⚠ {duplicateWarning}
        </p>
      )}

      {running && clickErrors > 0 && (
        <p className="mt-2 text-[10px] text-slate-500">
          Tercatat {clickErrors} klik pada diagram yang tidak sesuai soal. Tetap lanjutkan; catatan ini
          untuk analisis penguji.
        </p>
      )}
    </div>
  )
}
