import { CheckCircle2, CloudOff, Download, Trophy } from 'lucide-react'
import { downloadText, sessionsToJson } from '../../lib/testingExport'
import type { TestingSession } from '../../types/testing'

/** halaman penutup, personal dengan nama responden */
export function ThankYouScreen({
  nama,
  session,
  saveState,
  saveMessage,
}: {
  nama: string
  session: TestingSession | null
  saveState: 'idle' | 'saving' | 'saved' | 'local'
  saveMessage: string | null
}) {
  const success = session ? session.tasks.filter((t) => t.isSuccess).length : 0

  return (
    <div className="mx-auto max-w-xl space-y-3 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
        <Trophy className="h-6 w-6 text-green-700" />
      </div>
      <h2 className="text-lg font-bold text-slate-900">Terima kasih, {nama}!</h2>
      <p className="text-sm text-slate-600">
        Anda telah menyelesaikan seluruh rangkaian pengujian dashboard.
      </p>

      {session && (
        <div className="mx-auto grid max-w-sm grid-cols-2 gap-2 pt-1">
          <div className="rounded-lg border border-slate-200 p-2">
            <p className="text-[10px] uppercase text-slate-400">Task berhasil</p>
            <p className="text-lg font-bold tabular-nums text-slate-800">
              {success}
              <span className="text-xs text-slate-400"> / {session.tasks.length}</span>
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2">
            <p className="text-[10px] uppercase text-slate-400">Skor SUS</p>
            <p className="text-lg font-bold tabular-nums text-slate-800">
              {session.susScore.toFixed(1)}
            </p>
          </div>
        </div>
      )}

      {saveState === 'saved' && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-green-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> Jawaban tersimpan.
        </p>
      )}
      {saveState !== 'saved' && session && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left">
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-800">
            <CloudOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {saveMessage ?? 'Jawaban belum terkirim ke server, tetapi aman di browser ini.'}{' '}
              <strong>Unduh berkas jawaban</strong> lalu kirim ke penguji (WhatsApp atau email)
              supaya data Anda tidak hilang.
            </span>
          </p>
          <button
            type="button"
            onClick={() =>
              downloadText(
                `jawaban-${session.respondentNim}-${session.id.slice(-6)}.json`,
                sessionsToJson([session]),
              )
            }
            className="flex items-center gap-1.5 rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
          >
            <Download className="h-3.5 w-3.5" /> Unduh jawaban (JSON)
          </button>
        </div>
      )}
      {saveState === 'idle' && !session && (
        <p className="flex items-start justify-center gap-1.5 text-xs text-amber-700">
          <CloudOff className="h-3.5 w-3.5 shrink-0" />
          <span>{saveMessage ?? 'Jawaban belum terkirim. Beri tahu penguji.'}</span>
        </p>
      )}

      <p className="pt-1 text-[11px] text-slate-400">
        Anda boleh menutup tab ini.
      </p>
    </div>
  )
}
