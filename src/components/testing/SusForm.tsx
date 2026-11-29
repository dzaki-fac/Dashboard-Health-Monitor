import { useState } from 'react'
import { ClipboardCheck, RotateCcw, AlertTriangle } from 'lucide-react'
import { LIKERT_LABELS, SUS_ITEMS, SUS_MIN_SCORE, susScore } from '../../lib/sus'

/**
 * Formulir 10 item SUS (Likert 1–5). Tombol kirim baru aktif bila seluruh
 * item terisi.
 */
export function SusForm({
  answers,
  setAnswer,
  onSubmit,
  saving,
}: {
  answers: number[]
  setAnswer: (index: number, value: number) => void
  onSubmit: () => void
  saving: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  const complete = answers.every((a) => a >= 1 && a <= 5)
  const liveScore = complete ? susScore(answers) : null

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <header className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Kuesioner System Usability Scale (SUS)
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Anda telah menyelesaikan 6 task. Sekarang pilih tingkat kesetujuan Anda untuk
          masing-masing pernyataan (skala 1–5).
        </p>
      </header>

      <ol className="space-y-2">
        {SUS_ITEMS.map((item, i) => (
          <li
            key={i}
            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className="flex gap-2">
              <span className="text-[11px] font-semibold tabular-nums text-slate-400">
                {i + 1}.
              </span>
              <p className="text-xs leading-relaxed text-slate-800">{item}</p>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5].map((v) => {
                const active = answers[i] === v
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setAnswer(i, v)}
                    aria-pressed={active}
                    className={`flex-1 rounded-md border px-2 py-1.5 text-[10px] font-medium transition-colors ${
                      active
                        ? 'border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-300'
                        : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:bg-brand-50'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {v} · {LIKERT_LABELS[v]}
                  </button>
                )
              })}
            </div>
          </li>
        ))}
      </ol>

      {complete && liveScore !== null && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${
            liveScore >= SUS_MIN_SCORE
              ? 'border-green-200 bg-green-50 text-green-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" />
          Skor SUS: <strong className="tabular-nums">{liveScore.toFixed(1)}</strong>
          <span className="text-xs">/ 100 (target ≥ {SUS_MIN_SCORE})</span>
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs text-red-600">
          <AlertTriangle className="h-3.5 w-3.5" /> {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            if (!complete) {
              setError('Lengkapi seluruh 10 pernyataan sebelum mengirim.')
              return
            }
            setError(null)
            onSubmit()
          }}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800 disabled:bg-slate-200 disabled:text-slate-500"
        >
          {saving ? <RotateCcw className="h-4 w-4 animate-spin" /> : <ClipboardCheck className="h-4 w-4" />}
          {saving ? 'Menyimpan…' : 'Submit SUS'}
        </button>
      </div>
    </div>
  )
}
