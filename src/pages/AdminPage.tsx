import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Search,
  Eye,
  EyeOff,
  Trash2,
  RotateCcw,
  Download,
  LogOut,
  ShieldAlert,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react'
import { activeSessions, summarize } from '../lib/testingSummarize'
import { sessionsToCsv, downloadCsv, parseSessionsJson, downloadText, sessionsToJson } from '../lib/testingExport'
import {
  listSessions,
  excludeSession,
  restoreSession,
  deleteSession,
  readPending,
  writePending,
  syncPending,
  countSessions,
} from '../lib/testingStore'
import {
  formatDateTime,
  formatSpan,
  num,
  sessionDetailText,
  sessionTaskDetails,
  susDetail,
} from '../lib/testingDetail'
import { sessionErrorStats } from '../lib/testingErrors'
import { CONSENT_TEXT } from '../lib/testingConsent'
import { getSupabase } from '../lib/supabaseClient'
import { SUS_MIN_SCORE } from '../lib/sus'
import { TARGET_SEC } from '../lib/testingTasks'
import type { TestingSession } from '../types/testing'

function fmt(n: number | null, digits = 1): string {
  if (n === null) return 'N/A'
  return n.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function isSuspicious(s: TestingSession): boolean {
  const success = s.tasks.filter((t) => t.isSuccess).length
  const gaveUp = s.tasks.filter((t) => t.gaveUp).length
  const slow = s.tasks.some((t) => t.durationSec > 90)
  return (
    s.susScore < 50 ||
    success === 0 ||
    gaveUp >= 3 ||
    slow ||
    s.interruptions >= 2
  )
}

function SummaryCards({ sessions }: { sessions: TestingSession[] }) {
  const sum = useMemo(() => summarize(sessions), [sessions])
  const active = useMemo(() => activeSessions(sessions), [sessions])
  const consented = active.filter((s) => s.consentAt).length

  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-4">
        <div
          className={`rounded-xl border p-3 shadow-sm ${
            sum.pass.completion ? 'border-green-200 bg-green-50/60' : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <p className="text-[10px] font-medium uppercase text-slate-500">
            Completion Rate
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-800">
            {sum.completionRate === null ? 'N/A' : `${fmt(sum.completionRate * 100)}%`}
          </p>
          <p className="text-[10px] text-slate-500">
            {sum.pass.completion ? '✓' : '✗'} target ≥ 90%
          </p>
        </div>
        <div
          className={`rounded-xl border p-3 shadow-sm ${
            sum.pass.duration ? 'border-green-200 bg-green-50/60' : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <p className="text-[10px] font-medium uppercase text-slate-500">Time-on-Task</p>
          <p className="text-xl font-bold tabular-nums text-slate-800">
            {sum.meanDuration === null ? 'N/A' : `${fmt(sum.meanDuration)} s`}
          </p>
          <p className="text-[10px] text-slate-500">
            ± {fmt(sum.sdDuration)} s · {sum.pass.duration ? '✓' : '✗'} target ≤ {TARGET_SEC} s
          </p>
        </div>
        <div
          className={`rounded-xl border p-3 shadow-sm ${
            sum.pass.sus ? 'border-green-200 bg-green-50/60' : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <p className="text-[10px] font-medium uppercase text-slate-500">Skor SUS</p>
          <p className="text-xl font-bold tabular-nums text-slate-800">
            {sum.meanSus === null ? 'N/A' : fmt(sum.meanSus)}
          </p>
          <p className="text-[10px] text-slate-500">
            n = {sum.n} sesi · {sum.pass.sus ? '✓' : '✗'} target ≥ {SUS_MIN_SCORE}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-3 shadow-sm">
          <p className="text-[10px] font-medium uppercase text-slate-500">Error Rate</p>
          <p className="text-xl font-bold tabular-nums text-slate-800">
            {sum.errorRate === null ? 'N/A' : `${fmt(sum.errorRate)}%`}
          </p>
          <p className="text-[10px] text-slate-500">
            {sum.meanError === null
              ? 'belum ada data klik'
              : `rata-rata ${fmt(sum.meanError)} error per task`}{' '}
            · salah klik & salah filter
          </p>
        </div>
        <div
          className={`col-span-2 rounded-xl border p-3 shadow-sm sm:col-span-4 ${
            active.length > 0 && consented === active.length
              ? 'border-green-200 bg-green-50/60'
              : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <p className="text-[10px] font-medium uppercase text-slate-500">
            Persetujuan Kesediaan
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-800">
            {consented}/{active.length}
          </p>
          <p className="text-[10px] text-slate-500">
            sesi aktif dengan bukti centang pernyataan
            {consented < active.length &&
              ` · ${active.length - consented} sesi belum tercatat`}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[520px] text-left text-[11px]">
          <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
            <tr>
              <th className="px-2.5 py-1.5 font-medium">Task</th>
              <th className="px-2.5 py-1.5 font-medium">n</th>
              <th className="px-2.5 py-1.5 font-medium">Berhasil</th>
              <th className="px-2.5 py-1.5 font-medium">Menyerah</th>
              <th className="px-2.5 py-1.5 font-medium">Error</th>
              <th className="px-2.5 py-1.5 font-medium">Durasi (s)</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {sum.perTask.map((t) => (
              <tr key={t.taskId} className="border-t border-slate-100">
                <td className="px-2.5 py-1.5 font-medium text-slate-700">{t.label}</td>
                <td className="px-2.5 py-1.5 text-slate-600">{t.n}</td>
                <td
                  className={`px-2.5 py-1.5 ${
                    t.successRate !== null && t.successRate >= 0.9 ? 'text-green-700' : 'text-amber-700'
                  }`}
                >
                  {t.successRate === null ? 'N/A' : `${fmt(t.successRate * 100)}%`}
                </td>
                <td className="px-2.5 py-1.5 text-slate-600">
                  {t.gaveUpRate === null ? 'N/A' : `${fmt(t.gaveUpRate * 100)}%`}
                </td>
                <td
                  className={`px-2.5 py-1.5 ${
                    t.errorRate === null
                      ? 'text-slate-400'
                      : t.errorRate > 20
                        ? 'text-red-600'
                        : 'text-slate-600'
                  }`}
                >
                  {t.errorRate === null ? 'N/A' : `${fmt(t.errorRate)}%`}
                </td>
                <td className="px-2.5 py-1.5 text-slate-600">
                  {t.meanDuration === null ? 'N/A' : `${fmt(t.meanDuration)} ± ${fmt(t.sdDuration)}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * Detail lengkap satu responden: ringkasan, keenam task beserta soal,
 * jawaban, kunci, dan sepuluh pernyataan SUS. Tombol salin/unduh memudahkan
 * penguji memindahkan isinya ke laporan tanpa membaca JSON mentah.
 */
function SessionDetail({ s }: { s: TestingSession }) {
  const [copied, setCopied] = useState(false)
  const tasks = useMemo(() => sessionTaskDetails(s), [s])
  const sus = useMemo(() => susDetail(s), [s])
  const errStats = useMemo(() => sessionErrorStats([s]), [s])
  const success = s.tasks.filter((t) => t.isSuccess).length

  const tone: Record<string, string> = {
    benar: 'bg-green-100 text-green-700',
    salah: 'bg-red-100 text-red-700',
    menyerah: 'bg-slate-200 text-slate-600',
    terputus: 'bg-red-200 text-red-800',
  }

  const onCopy = async () => {
    const text = sessionDetailText(s)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.alert('Browser menolak akses clipboard. Gunakan tombol Unduh JSON.')
    }
  }

  return (
    <div className="mt-2 space-y-2 rounded-lg bg-white p-2.5 ring-1 ring-slate-200">
      <div className="grid gap-1 text-[11px] text-slate-600 sm:grid-cols-2">
        <p>
          <span className="text-slate-400">Mulai:</span> {formatDateTime(s.startedAt)}
        </p>
        <p>
          <span className="text-slate-400">Selesai:</span> {formatDateTime(s.completedAt)}
        </p>
        <p>
          <span className="text-slate-400">Persetujuan:</span>{' '}
          {s.consentAt ? (
            <span className="text-slate-700">
              <strong className="text-green-700">✓ bersedia</strong> ·{' '}
              {formatDateTime(s.consentAt)}
              <span className="ml-1 text-slate-400">({s.consentVersion ?? 'v?'})</span>
            </span>
          ) : (
            <span className="text-amber-700">tidak tercatat</span>
          )}
        </p>
        <p className="sm:col-span-2">
          <span className="text-slate-400">Pernyataan yang disetujui:</span>{' '}
          {s.consentAt ? (
            <span className="italic text-slate-600">“{CONSENT_TEXT}”</span>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </p>
        <p>
          <span className="text-slate-400">Durasi sesi:</span>{' '}
          {formatSpan(s.startedAt, s.completedAt)}
        </p>
        <p>
          <span className="text-slate-400">Task benar:</span> {success}/{s.tasks.length} ·
          completion {num(s.completionRate * 100, 1)}%
        </p>
        <p>
          <span className="text-slate-400">Skor SUS:</span> {num(s.susScore, 1)}{' '}
          <span className={s.susScore >= SUS_MIN_SCORE ? 'text-green-700' : 'text-amber-700'}>
            ({s.susScore >= SUS_MIN_SCORE ? '✓' : '✗'} target {SUS_MIN_SCORE})
          </span>
        </p>
        <p>
          <span className="text-slate-400">Interupsi:</span> {s.interruptions}
        </p>
        <p>
          <span className="text-slate-400">Error:</span>{' '}
          {errStats.hasData ? (
            <span
              className={errStats.errors > 0 ? 'font-medium text-red-700' : 'text-slate-700'}
            >
              {errStats.errors} kejadian dari {errStats.clicks ?? 0} klik diagram
              {errStats.rate === null ? '' : ` (${num(errStats.rate, 1)}%)`} · salah klik{' '}
              {errStats.byKind.chart}, salah filter {errStats.byKind.filter}
            </span>
          ) : (
            <span className="text-slate-400">tidak tercatat (sesi lama)</span>
          )}
        </p>
        {s.excludedAt && (
          <p>
            <span className="text-slate-400">Dikecualikan:</span> {s.excludedAt} ·{' '}
            {s.excludedReason ?? 'tanpa alasan'}
          </p>
        )}
        <p className="sm:col-span-2">
          <span className="text-slate-400">User agent:</span>{' '}
          <span className="break-all">{s.userAgent}</span>
        </p>
      </div>

      <div className="space-y-1.5">
        {tasks.map((t) => (
          <div key={t.taskNo} className="rounded-md border border-slate-200 p-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${tone[t.status.tone]}`}
              >
                {t.status.text}
              </span>
              <span className="font-semibold text-slate-700">Task {t.taskNo}</span>
              <span className="text-slate-500">{t.label}</span>
              <span className="tabular-nums text-slate-500">
                {num(t.durationSec, 1)} s{' '}
                <span
                  className={t.withinTarget ? 'text-green-700' : 'text-amber-700'}
                  title={`target ${TARGET_SEC} s`}
                >
                  ({t.withinTarget ? '≤' : '>'} {TARGET_SEC} s)
                </span>
              </span>
            </div>
            <p className="mt-1 text-slate-500">{t.prompt}</p>
            <div className="mt-1 grid gap-0.5 sm:grid-cols-2">
              <p>
                <span className="text-slate-400">Jawaban:</span>{' '}
                <span className="font-medium text-slate-800">{t.answer}</span>
              </p>
              <p>
                <span className="text-slate-400">Kunci:</span>{' '}
                <span className="font-medium text-slate-800">{t.truth}</span>
              </p>
            </div>
            {t.filter && (
              <p className="text-[10px] text-slate-500">
                <span className="text-slate-400">Filter saat submit:</span> {t.filter}
              </p>
            )}
            {t.chartClicks !== null && (
              <p className="text-[10px] text-slate-500">
                <span className="text-slate-400">Klik diagram:</span> {t.chartClicks}
                {t.errorCount !== null && t.errorCount > 0 && (
                  <span className="ml-1 font-medium text-red-600">
                    · {t.errorCount} salah
                  </span>
                )}
              </p>
            )}
            {t.errorDetail.length > 0 && (
              <ul className="mt-0.5 list-disc pl-3 text-[10px] text-red-600">
                {t.errorDetail.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
            {t.reason && !t.status.tone.includes('benar') && (
              <p className="text-[10px] text-red-600">{t.reason}</p>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-md border border-slate-200 p-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          Jawaban SUS
        </p>
        <ol className="mt-1 space-y-0.5 text-[11px]">
          {sus.map((r) => (
            <li key={r.no} className="flex gap-1.5">
              <span className="tabular-nums text-slate-400">{r.no}.</span>
              <span className="flex-1 text-slate-600">{r.item}</span>
              <span className="tabular-nums font-semibold text-slate-800">{r.answer}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onCopy}
          className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
        >
          {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Tersalin' : 'Salin detail'}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadText(
              `sesi-${s.respondentNim}-${s.id.slice(-6)}.json`,
              sessionsToJson([s]),
            )
          }
          className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50"
        >
          <Download className="h-3 w-3" /> Unduh sesi (JSON)
        </button>
      </div>
    </div>
  )
}

function SessionRowView({
  s,
  localOnly,
  onExclude,
  onRestore,
  onDelete,
}: {
  s: TestingSession
  localOnly: boolean
  onExclude: (s: TestingSession) => void
  onRestore: (s: TestingSession) => void
  onDelete: (s: TestingSession) => void
}) {
  const [open, setOpen] = useState(false)
  const success = s.tasks.filter((t) => t.isSuccess).length
  const excluded = Boolean(s.excludedAt)

  return (
    <li
      className={`border-t border-slate-100 px-2 py-2 text-xs ${
        excluded ? 'bg-slate-50 opacity-70' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1 tabular-nums text-slate-500 hover:text-brand-700"
        >
          {open ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {s.id.slice(-13)}
        </button>
        <span className="font-semibold tabular-nums text-slate-800">{s.respondentNim}</span>
        <span className="text-slate-600">{s.respondentNama}</span>

        <span className="flex gap-1">
          {s.tasks.map((t) => (
            <span
              key={t.taskNo}
              title={
                t.interrupted
                  ? 'terputus (refresh)'
                  : t.gaveUp
                    ? 'menyerah'
                    : t.isSuccess
                      ? 'benar'
                      : 'salah'
              }
              className={`rounded px-1 py-0.5 text-[9px] font-bold ${
                t.interrupted
                  ? 'bg-red-200 text-red-800'
                  : t.gaveUp
                    ? 'bg-slate-200 text-slate-500'
                    : t.isSuccess
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
              }`}
            >
              T{t.taskNo}
            </span>
          ))}
        </span>

        <span className="tabular-nums text-slate-500">
          {success}/{s.tasks.length} benar · {fmt(s.meanDuration)} s · SUS {fmt(s.susScore)}
        </span>

        {s.consentAt ? (
          <span
            title={`Disetujui ${formatDateTime(s.consentAt)} (${s.consentVersion ?? 'v?'})`}
            className="rounded bg-green-100 px-1.5 py-0.5 text-[9px] font-medium text-green-700"
          >
            ✓ setuju
          </span>
        ) : (
          <span
            title="Sesi sebelum pernyataan kesediaan ditambahkan"
            className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-700"
          >
            tanpa catatan
          </span>
        )}

        {s.interruptions > 0 && (
          <span
            title="responden refresh / menutup tab di tengah task"
            className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-medium text-red-700"
          >
            {s.interruptions}× terputus
          </span>
        )}

        {isSuspicious(s) && !excluded && (
          <span className="flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-700">
            <AlertTriangle className="h-3 w-3" /> mencurigakan
          </span>
        )}
        {excluded && (
          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] text-slate-600">
            dikecualikan: {s.excludedReason ?? '-'}
          </span>
        )}

        <span className="ml-auto flex gap-1">
          {!localOnly && (
            <>
              {excluded ? (
                <button
                  type="button"
                  onClick={() => onRestore(s)}
                  className="flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[10px] text-slate-600 hover:bg-white"
                >
                  <RotateCcw className="h-3 w-3" /> Buka kembali
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onExclude(s)}
                  className="flex items-center gap-1 rounded border border-amber-300 px-2 py-1 text-[10px] text-amber-700 hover:bg-amber-50"
                >
                  <EyeOff className="h-3 w-3" /> Kecualikan
                </button>
              )}
              <button
                type="button"
                onClick={() => onDelete(s)}
                className="flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[10px] text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" /> Hapus
              </button>
            </>
          )}
        </span>
      </div>

      {open && <SessionDetail s={s} />}
    </li>
  )
}

export function AdminPage({
  email,
  signOut,
  mode = 'server',
}: {
  email: string
  signOut: () => void
  /** 'local' = tanpa Supabase; hanya membaca buffer browser + ekspor CSV */
  mode?: 'server' | 'local'
}) {
  const localOnly = mode === 'local'
  const [sessions, setSessions] = useState<TestingSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showExcluded, setShowExcluded] = useState(false)
  const [query, setQuery] = useState('')
  const [pendingCount, setPendingCount] = useState(() => readPending().length)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  /**
   * `null` = belum diperiksa. `false` = login berhasil tetapi email tidak ada
   * di `testing_admins`, sehingga RLS mengembalikan nol baris tanpa error.
   * Tanpa penanda ini panel tampak seperti "belum ada responden".
   */
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [serverCount, setServerCount] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setSessions(localOnly ? readPending() : await listSessions())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat sesi.')
    } finally {
      setLoading(false)
    }
    if (localOnly) return
    const sb = getSupabase()
    if (sb) {
      // count() hanya bisa melihat baris yang lolos RLS, jadi angka ini sekaligus
      // membuktikan apakah akun ini benar-benar penguji terdaftar.
      const { data, error: rpcError } = await sb.rpc('is_testing_admin')
      if (!rpcError) setIsAdmin(Boolean(data))
      setServerCount(await countSessions())
    }
  }, [localOnly])

  useEffect(() => {
    void load()
  }, [load])

  const visible = sessions
    .filter((s) => showExcluded || !s.excludedAt)
    .filter(
      (s) =>
        query.trim() === '' ||
        s.respondentNim.includes(query.trim()) ||
        s.respondentNama.toLowerCase().includes(query.trim().toLowerCase()),
    )

  const onExclude = async (s: TestingSession) => {
    if (localOnly) {
      window.alert('Mode lokal: pengecualian hanya tersedia saat Supabase tersambung.')
      return
    }
    const reason = window.prompt(
      `Alasan mengecualikan sesi ${s.respondentNim}? (mis. jawaban asal, salah input)`,
    )
    if (reason === null) return
    if (reason.trim() === '') {
      window.alert('Alasan wajib diisi.')
      return
    }
    try {
      await excludeSession(s.id, reason.trim(), email)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Gagal mengecualikan.')
    }
  }

  const onRestore = async (s: TestingSession) => {
    if (localOnly) return
    try {
      await restoreSession(s.id)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Gagal membuka kembali.')
    }
  }

  const onDelete = async (s: TestingSession) => {
    if (localOnly) {
      window.alert('Mode lokal: hapus permanen hanya tersedia saat Supabase tersambung.')
      return
    }
    const typed = window.prompt(
      `HAPUS PERMANEN sesi ${s.respondentNama} (${s.respondentNim})?\nIni tidak bisa dibatalkan. Ketik ulang NIM untuk melanjutkan.`,
    )
    if (typed === null) return
    if (typed.trim() !== s.respondentNim) {
      window.alert('NIM tidak cocok. Penghapusan dibatalkan.')
      return
    }
    try {
      await deleteSession(s.id)
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Gagal menghapus.')
    }
  }

  const onExport = (includeExcluded: boolean) => {
    const csv = sessionsToCsv(sessions, { includeExcluded })
    const stamp = new Date().toISOString().slice(0, 10)
    downloadCsv(`pengujian-kinerja-${stamp}${includeExcluded ? '-semua' : ''}.csv`, csv)
  }

  const onSync = async () => {
    const res = await syncPending()
    setPendingCount(readPending().length)
    setSyncMsg(`${res.sent} terkirim, ${res.failed} gagal.`)
    await load()
  }

  /** impor berkas JSON hasil "Unduh jawaban" dari perangkat responden */
  const onImport = async (file: File) => {
    try {
      const incoming = parseSessionsJson(await file.text())
      const existing = new Map(readPending().map((s) => [s.id, s]))
      let added = 0
      for (const s of incoming) {
        if (!existing.has(s.id)) {
          existing.set(s.id, s)
          added++
        }
      }
      writePending([...existing.values()])
      setPendingCount(readPending().length)
      setSyncMsg(
        `${added} sesi baru diimpor${added < incoming.length ? ` (${incoming.length - added} duplikat dilewati)` : ''}.` +
          (localOnly ? '' : ' Tekan Sinkronkan untuk mengirim ke server.'),
      )
      await load()
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Gagal membaca berkas.')
    }
  }

  return (
    <div className="space-y-3">
      {localOnly && (
        <p className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-800">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Mode lokal</strong>. Supabase belum dikonfigurasi, jadi halaman ini hanya
            menampilkan sesi yang tersimpan di browser penguji ini. Kumpulkan berkas{' '}
            <strong>JSON</strong> dari perangkat responden lewat tombol <strong>Impor JSON</strong>.{' '}
            Untuk data terpusat + login, isi <code>VITE_SUPABASE_URL</code> dan{' '}
            <code>VITE_SUPABASE_ANON_KEY</code>.
          </span>
        </p>
      )}

      {!localOnly && isAdmin === false && (
        <div className="flex flex-wrap items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-[11px] leading-relaxed text-red-800">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">
            <strong>Email ini belum terdaftar sebagai penguji.</strong> Login berhasil, tetapi
            RLS hanya mengizinkan email yang ada di tabel <code>testing_admins</code> membaca
            data. Akibatnya panel ini tampak kosong walau responden sudah mengirim jawaban.
            Daftarkan <code>{email}</code> di tabel itu, lalu muat ulang halaman.
          </span>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-md border border-red-300 bg-white px-2 py-1 text-[10px] font-medium text-red-700 hover:bg-red-100"
          >
            Muat ulang
          </button>
        </div>
      )}

      <SummaryCards sessions={sessions} />

      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-md border border-slate-300 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIM / nama…"
              className="w-40 bg-transparent text-xs outline-none"
            />
          </label>

          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={showExcluded}
              onChange={(e) => setShowExcluded(e.target.checked)}
            />
            tampilkan dikecualikan ({sessions.filter((s) => s.excludedAt).length})
          </label>

          <span className="text-[11px] text-slate-400">
            {activeSessions(sessions).length} sesi aktif · {visible.length} tampil
            {serverCount !== null && !localOnly && ` · server ${serverCount} baris`}
          </span>

          <span className="ml-auto flex flex-wrap gap-1.5">
            <label className="flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
              Impor JSON
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void onImport(f)
                  e.currentTarget.value = ''
                }}
              />
            </label>
            {!localOnly && pendingCount > 0 && (
              <button
                type="button"
                onClick={onSync}
                className="flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Sinkronkan ({pendingCount} lokal)
              </button>
            )}
            <button
              type="button"
              onClick={() => onExport(false)}
              className="flex items-center gap-1.5 rounded-md bg-brand-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-brand-800"
            >
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => onExport(true)}
              className="flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> + dikecualikan
            </button>
            {!localOnly && (
              <button
                type="button"
                onClick={signOut}
                className="flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" /> Keluar
              </button>
            )}
          </span>
        </div>

        {syncMsg && <p className="mt-1.5 text-[11px] text-slate-500">{syncMsg}</p>}

        {loading && <p className="p-3 text-xs text-slate-500">Memuat sesi…</p>}
        {error && (
          <p className="flex items-center gap-1.5 p-3 text-xs text-red-600">
            <ShieldAlert className="h-3.5 w-3.5" /> {error}
          </p>
        )}

        {!loading && !error && (
          <>
            <ul className="mt-2">
              {visible.length === 0 && (
                <li className="p-3 text-xs text-slate-400">Belum ada sesi.</li>
              )}
              {visible.map((s) => (
                <SessionRowView
                  key={s.id}
                  s={s}
                  localOnly={localOnly}
                  onExclude={onExclude}
                  onRestore={onRestore}
                  onDelete={onDelete}
                />
              ))}
            </ul>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => load()}
                className="flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Muat ulang
              </button>
            </div>
          </>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400">
        {localOnly
          ? 'Mode lokal: sesi dibaca dari browser ini. Responden mengunduh berkas JSON di layar penutup, lalu Anda mengimpornya lewat tombol "Impor JSON". Tanpa server, pengecualian dan hapus permanen tidak tersedia.'
          : 'Kecualikan = baris disembunyikan dari rekap & CSV, tetapi tetap tersimpan sebagai audit (bisa dibuka kembali). Hapus permanen tidak dapat dibatalkan. Data di sini hanya terlihat oleh akun penguji.'}
      </p>
    </div>
  )
}
