import { useMemo } from 'react'
import { Card, LoadingState, ErrorState } from '../components/ui/primitives'
import { FilterProvider, useFilters } from '../hooks/useFilters'
import { useDataset } from '../hooks/useDataset'
import { useTestingSession } from '../hooks/useTestingSession'
import { ChoroplethMap } from '../components/map/ChoroplethMap'
import { TrendChart } from '../components/charts/TrendChart'
import { RankChart } from '../components/charts/RankChart'
import { CompositionChart } from '../components/charts/CompositionChart'
import { GrowthChart } from '../components/charts/GrowthChart'
import { GlobalFilters } from '../components/filters/GlobalFilters'
import { TestingHeader } from '../components/testing/TestingHeader'
import { IdentityForm } from '../components/testing/IdentityForm'
import { IntroScreen } from '../components/testing/IntroScreen'
import { TaskPanel } from '../components/testing/TaskPanel'
import { SusForm } from '../components/testing/SusForm'
import { ThankYouScreen } from '../components/testing/ThankYouScreen'
import { hasSupabase } from '../lib/supabaseClient'

function TestingBody() {
  const { allRows, filters, reset } = useFilters()

  const kabupatenList = useMemo(() => {
    const m = new Map<number, string>()
    for (const r of allRows) m.set(r.kode_kabupaten_kota, r.nama_kabupaten_kota)
    return [...m.entries()]
      .map(([kode, nama]) => ({ kode, nama }))
      .sort((a, b) => a.nama.localeCompare(b.nama))
  }, [allRows])

  const t = useTestingSession(allRows, filters, reset)

  return (
    <div className="min-h-screen">
      <TestingHeader
        note={
          t.step === 'task'
            ? `Task ${t.taskIndex + 1} dari ${t.totalTasks} · pengujian kinerja`
            : 'Pengujian Kinerja Dashboard'
        }
        right={
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              hasSupabase
                ? 'border-green-200 bg-green-50 text-green-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            {hasSupabase ? 'Supabase tersambung' : 'Mode lokal'}
          </span>
        }
      />

      <main className="mx-auto max-w-7xl space-y-3 px-4 py-3">
        {t.notice && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <span className="flex-1">⚠ {t.notice}</span>
            <button
              type="button"
              onClick={t.discardAndRestart}
              className="rounded-md border border-amber-300 bg-white px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
            >
              Mulai dari awal
            </button>
          </div>
        )}

        {(t.step === 'task' || t.step === 'sus') && (
          <GlobalFilters kabupatenList={kabupatenList} />
        )}

        {t.step === 'identity' && (
          <IdentityForm
            nama={t.nama}
            nim={t.nim}
            setNama={t.setNama}
            setNim={t.setNim}
            onStart={t.startSession}
            interrupted={t.interruptions > 0}
          />
        )}

        {t.step === 'intro' && <IntroScreen nama={t.nama} onStart={t.beginTasks} />}

        {t.step === 'task' && (
          <>
            <TaskPanel
              task={t.currentTask}
              index={t.taskIndex}
              total={t.totalTasks}
              running={t.running}
              startMs={t.startMs}
              answer={t.answer}
              setAnswer={t.setAnswer}
              canSubmit={t.canSubmit}
              filterOk={t.filterOk}
              regions={t.regions}
              years={t.years}
              ambiguous={t.ambiguous}
              targetSec={t.TARGET_SEC}
              filterSnapshot={filters}
              onSubmit={t.submitAnswer}
              onGiveUp={t.giveUp}
              onStart={t.startTask}
            />

            <div className="grid gap-3 xl:grid-cols-2">
              <Card
                title="Diagram 1 — Peta Sebaran"
                info="Klik wilayah pada peta untuk memfilter dashboard (cross-filter). Warna biru makin pekat = jumlah fasilitas makin banyak."
              >
                <ChoroplethMap />
              </Card>
              <Card title="Diagram 2 — Tren Fasilitas 2018–2024">
                <TrendChart />
              </Card>
              <Card title="Diagram 3 — Peringkat Wilayah">
                <RankChart />
              </Card>
              <Card title="Diagram 4 — Komposisi Jenis (tanpa Posyandu)">
                <CompositionChart />
              </Card>
              <Card title="Diagram 5 — Pertumbuhan 2018–2024">
                <GrowthChart />
              </Card>
            </div>
          </>
        )}

        {t.step === 'sus' && (
          <SusForm
            answers={t.susAnswers}
            setAnswer={t.setSusAnswer}
            onSubmit={t.submitSus}
            saving={t.saveState === 'saving'}
          />
        )}

        {t.step === 'done' && (
          <ThankYouScreen
            nama={t.nama}
            session={t.finalSession}
            saveState={t.saveState}
            saveMessage={t.saveMessage}
          />
        )}
      </main>
    </div>
  )
}

export default function TestingApp() {
  const { loading, error, rows, geo } = useDataset()
  if (loading) return <LoadingState label="Memuat dataset…" />
  if (error) return <ErrorState message={error} />
  if (rows.length === 0 || !geo) return <ErrorState message="Dataset tidak tersedia." />
  return (
    <FilterProvider rows={rows} geo={geo}>
      <TestingBody />
    </FilterProvider>
  )
}
