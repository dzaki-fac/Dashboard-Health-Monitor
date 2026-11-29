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
import { QualityHeatmap } from '../components/charts/QualityHeatmap'
import { GlobalFilters } from '../components/filters/GlobalFilters'
import { TestingHeader } from '../components/testing/TestingHeader'
import { IdentityForm } from '../components/testing/IdentityForm'
import { IntroScreen } from '../components/testing/IntroScreen'
import { TaskPanel } from '../components/testing/TaskPanel'
import { SusForm } from '../components/testing/SusForm'
import { ThankYouScreen } from '../components/testing/ThankYouScreen'
import type { ChartId } from '../lib/testingErrors'

/**
 * Kartu diagram yang mencatat klik. Pemanggilan `onChartClick` terjadi pada
 * fase capture sehingga klik di mana pun dalam kartu (termasuk kontrol di
 * dalam chart) ikut terhitung sebagai "melihat diagram ini".
 *
 * Urutan kartu sengaja mengikuti dashboard utama (`OverviewPage`), bukan nomor
 * task, supaya responden melihat susunan yang sama dengan yang mereka kenali.
 * Nomor task tetap ditampilkan sebagai chip agar kartu mana milik soal mana
 * tetap jelas.
 */
function ChartCard({
  id,
  taskNo,
  title,
  info,
  onChartClick,
  children,
}: {
  id: ChartId
  taskNo: number
  title: string
  info?: string
  onChartClick: (chart: ChartId) => void
  children: React.ReactNode
}) {
  return (
    <div
      onClickCapture={() => onChartClick(id)}
      onKeyDownCapture={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onChartClick(id)
      }}
      data-chart={id}
    >
      <Card
        title={title}
        info={info}
        right={
          <span className="shrink-0 rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-200">
            Task {taskNo}
          </span>
        }
      >
        {children}
      </Card>
    </div>
  )
}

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

        {/*
         * Panel soal berada DI ATAS filter dan menempel saat halaman digulir,
         * supaya responden tetap bisa membaca soal sambil melihat diagram di
         * bawahnya. `top-[62px]` = tinggi navbar tiruan yang juga sticky, jadi
         * panel berhenti tepat di bawahnya dan tidak tertutup.
         */}
        {t.step === 'task' && (
          <div className="sticky top-[62px] z-30 -mx-4 border-b border-slate-200 bg-slate-50/95 px-4 py-2 backdrop-blur">
            <TaskPanel
              task={t.currentTask}
              index={t.taskIndex}
              total={t.totalTasks}
              running={t.running}
              startMs={t.startMs}
              answer={t.answer}
              setAnswer={t.setAnswer}
              canSubmit={t.canSubmit}
              regions={t.regions}
              years={t.years}
              ambiguous={t.ambiguous}
              targetSec={t.TARGET_SEC}
              clickErrors={t.clickSummary.errors}
              onSubmit={t.submitAnswer}
              onGiveUp={t.giveUp}
              onStart={t.startTask}
            />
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

        {/*
         * Diagram hanya dirender setelah responden menekan Mulai. Sebelum itu
         * yang tampil cuma teks soal, jadi jawaban tidak bisa "diintip" dari
         * grafik sebelum timer berjalan.
         *
         * Setiap kartu dibungkus handler klik: menekan diagram yang tidak
         * sesuai soal dicatat sebagai salah klik (bukan diblokir), sehingga
         * panel admin bisa melaporkan error rate per task.
         *
         * Urutan kartu mengikuti dashboard utama (tren+peta, lalu peringkat+
         * pertumbuhan, lalu komposisi+kualitas data), sedangkan nomor task
         * tetap milik kartunya. Pemetaan `data-chart` → task tidak berubah,
         * jadi pencatatan salah klik tidak terpengaruh susunan ini.
         */}
        {t.step === 'task' && t.running && (
          <div className="grid gap-3 xl:grid-cols-2">
            <ChartCard
              id="tren"
              taskNo={2}
              title="Tren Fasilitas 2018–2024"
              onChartClick={t.registerChartClick}
              info="CBQ 1 — pola jumlah setiap jenis fasilitas per tahun. Tiap jenis punya panel & skala Y sendiri karena rentang magnitudonya sangat berbeda (Posyandu ±54.000 vs RS Khusus ±70); satu skala bersama membuat semua jenis selain Posyandu menempel di nol. Tahun tanpa nilai valid tetap garis putus, bukan nol."
            >
              <TrendChart />
            </ChartCard>
            <ChartCard
              id="peta"
              taskNo={1}
              title={`Persebaran Wilayah ${filters.tahun}`}
              onChartClick={t.registerChartClick}
              info="Choropleth jumlah fasilitas per kabupaten/kota pada tahun fokus. Klik wilayah untuk memfilter dashboard; warna biru makin pekat berarti jumlah fasilitas makin banyak."
            >
              <ChoroplethMap />
            </ChartCard>
            <ChartCard
              id="peringkat"
              taskNo={3}
              title={`Peringkat Wilayah ${filters.tahun}`}
              onChartClick={t.registerChartClick}
              info="CBQ 2 — peringkat kompetisi: nilai seri = peringkat sama. Batang biru muda = data belum lengkap (peringkat berbasis nilai parsial)."
            >
              <RankChart />
            </ChartCard>
            <ChartCard
              id="pertumbuhan"
              taskNo={5}
              title="Pertumbuhan 2018–2024"
              onChartClick={t.registerChartClick}
              info="CBQ 3 — growth = (N2024 − N2018) / N2018 × 100% per jenis. Cakupan tetap 2018–2024. N/A bila dasar 2018 = 0 atau periode tidak tersedia."
            >
              <GrowthChart />
            </ChartCard>
            <ChartCard
              id="komposisi"
              taskNo={4}
              title={`Komposisi Jenis per Wilayah ${filters.tahun}`}
              onChartClick={t.registerChartClick}
              info="CBQ 4 — 100% stacked bar tanpa Posyandu. Segmen abu-abu = kategori tidak tersedia; wilayah tidak dinormalisasi ke 100%."
            >
              <CompositionChart />
            </ChartCard>
            <ChartCard
              id="heatmap"
              taskNo={6}
              title="Kualitas Data"
              onChartClick={t.registerChartClick}
              info="CBQ 5 — sebaran zero_suspected / zero_unverified per jenis × tahun (dataset penuh, tanpa filter). Merah = perlu verifikasi ke produsen data, bukan bukti kesalahan."
            >
              <QualityHeatmap />
            </ChartCard>
          </div>
        )}

        {t.step === 'task' && !t.running && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-500">
              Diagram akan muncul setelah Anda menekan Mulai pada panel soal di atas.
            </p>
          </div>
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
