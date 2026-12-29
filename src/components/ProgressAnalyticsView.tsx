import React, { useMemo, useRef, useState } from 'react'
import {
  Activity,
  Download,
  Footprints,
  Minus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Upload,
  Zap,
} from 'lucide-react'
import { MUSCLE_LABELS } from '../data/exercises'
import type {
  ExerciseDefinition,
  FatigueReason,
  WorkoutSessionLog,
} from '../types/gym'
import { estimate1RM } from '../utils/scienceEngine'

interface ProgressAnalyticsViewProps {
  logs: WorkoutSessionLog[]
  catalog: ExerciseDefinition[]
  onDeleteLog: (id: string) => void
  onLoadDemoData: () => void
  onClearAllLogs: () => void
  onImportBackup: (importedLogs: WorkoutSessionLog[]) => void
}

const REASON_TEXT: Record<FatigueReason, string> = {
  fit_optimal: 'Kondisi Fit',
  tidur_kurang: 'Kurang Tidur',
  kerja_capek: 'Capek Aktivitas/Kerja',
  makan_kurang: 'Kurang Makan/Energi',
  doms_belum_pulih: 'Otot Masih Pegal (DOMS)',
}

export const ProgressAnalyticsView: React.FC<ProgressAnalyticsViewProps> = ({
  logs,
  catalog,
  onDeleteLog,
  onLoadDemoData,
  onClearAllLogs,
  onImportBackup,
}) => {
  const catalogMap = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog])
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Chronological logs (oldest -> newest) for progression analysis
  const chronoLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) => new Date(a.dateISO).getTime() - new Date(b.dateISO).getTime()
      ),
    [logs]
  )

  // Build per-exercise progression timelines
  const exerciseTimelines = useMemo(() => {
    const map = new Map<
      string,
      {
        exercise: ExerciseDefinition
        points: {
          dateISO: string
          dateShort: string
          best1RM: number
          topWeight: number
          topReps: number
          volume: number
        }[]
      }
    >()

    for (const log of chronoLogs) {
      const d = new Date(log.dateISO)
      const dateShort = `${d.getDate()}/${d.getMonth() + 1}`

      for (const item of log.exercises) {
        const completed = item.sets.filter((s) => s.completed && s.reps > 0)
        if (completed.length === 0) continue
        const def = catalogMap.get(item.exerciseId)
        if (!def) continue

        let best1RM = 0
        let topWeight = 0
        let topReps = 0
        let volume = 0

        for (const s of completed) {
          const e1rm = estimate1RM(s.weightKg, s.reps)
          volume += s.weightKg * s.reps
          if (e1rm > best1RM) {
            best1RM = e1rm
            topWeight = s.weightKg
            topReps = s.reps
          }
        }

        const entry = map.get(def.id) ?? { exercise: def, points: [] }
        entry.points.push({
          dateISO: log.dateISO,
          dateShort,
          best1RM,
          topWeight,
          topReps,
          volume: Math.round(volume),
        })
        map.set(def.id, entry)
      }
    }

    return Array.from(map.values()).sort((a, b) => b.points.length - a.points.length)
  }, [chronoLogs, catalogMap])

  const [selectedExId, setSelectedExId] = useState<string>('')

  const activeTimeline = useMemo(() => {
    if (exerciseTimelines.length === 0) return null
    return (
      exerciseTimelines.find((t) => t.exercise.id === selectedExId) ??
      exerciseTimelines[0]
    )
  }, [exerciseTimelines, selectedExId])

  // Overall Workout Quality & Improvement Verdict
  const verdict = useMemo(() => {
    let improvingCount = 0
    let stableCount = 0
    let decliningCount = 0

    for (const tl of exerciseTimelines) {
      if (tl.points.length < 2) {
        stableCount++
        continue
      }
      const first = tl.points[0].best1RM
      const latest = tl.points[tl.points.length - 1].best1RM
      if (latest > first + 0.3) improvingCount++
      else if (latest < first - 0.5) decliningCount++
      else stableCount++
    }

    const heavyLogs = logs.filter((l) => l.feeling === 'heavy')
    const lightOrGoodLogs = logs.filter((l) => l.feeling !== 'heavy')

    // Top fatigue reason
    const reasonCounter = new Map<FatigueReason, number>()
    for (const hl of heavyLogs) {
      reasonCounter.set(hl.fatigueReason, (reasonCounter.get(hl.fatigueReason) ?? 0) + 1)
    }
    let topReason: FatigueReason | null = null
    let maxCount = 0
    for (const [r, c] of reasonCounter.entries()) {
      if (c > maxCount) {
        maxCount = c
        topReason = r
      }
    }

    return {
      improvingCount,
      stableCount,
      decliningCount,
      heavyCount: heavyLogs.length,
      goodCount: lightOrGoodLogs.length,
      topHeavyReason: topReason ? REASON_TEXT[topReason] : null,
    }
  }, [exerciseTimelines, logs])

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gympulse-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        if (Array.isArray(parsed)) {
          onImportBackup(parsed)
        } else {
          window.alert('Format file backup tidak valid.')
        }
      } catch {
        window.alert('Gagal membaca file JSON backup.')
      }
    }
    reader.readAsText(file)
  }

  if (logs.length === 0) {
    return (
      <div className="p-8 rounded-3xl bg-zinc-900 border border-zinc-800 text-center space-y-4">
        <Activity className="w-12 h-12 text-emerald-400 mx-auto" />
        <h2 className="text-xl font-bold text-zinc-100">
          Belum Ada Riwayat Latihan Tercatat
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
          Begitu kamu menyelesaikan sesi latihan pertamamu (atau memuat contoh data 3 minggu), halaman ini otomatis menilai apakah latihanmu meningkat, stagnan, atau kecapekan.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            onClick={onLoadDemoData}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" /> Lihat Simulasi Progres 3 Minggu
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4" /> Import Backup JSON (Pindah HP/PC)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top Evaluation Card: "Apakah Latihanku Bagus & Meningkat?" */}
      <div className="p-5 sm:p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300">
              Evaluasi Otomatis Progresmu
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-100 mt-2">
              {verdict.improvingCount > 0
                ? `Mantap! ${verdict.improvingCount} Gerakan Mengalami Kenaikan Kekuatan`
                : 'Fondasi Konsistensi Terbangun — Kejar +1 Rep di Sesi Berikutnya!'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportJSON}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5"
              title="Download data untuk dipindah ke HP atau PC"
            >
              <Download className="w-3.5 h-3.5" /> Backup Data
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" /> Import
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800">
            <div className="text-xs text-zinc-400">Status Progressive Overload</div>
            <div className="flex items-center gap-3 mt-1.5 text-sm font-bold">
              <span className="text-emerald-400">📈 {verdict.improvingCount} Naik</span>
              <span className="text-zinc-300">➖ {verdict.stableCount} Stabil</span>
              {verdict.decliningCount > 0 && (
                <span className="text-rose-400">📉 {verdict.decliningCount} Turun</span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800">
            <div className="text-xs text-zinc-400">Kualitas Energi Sesi</div>
            <div className="text-sm font-bold text-zinc-100 mt-1.5">
              {verdict.goodCount} Sesi Enteng/Pas • {verdict.heavyCount} Sesi Berat
            </div>
            {verdict.topHeavyReason && (
              <div className="text-[11px] text-amber-300 mt-0.5">
                Pemicu utama berat: {verdict.topHeavyReason}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800">
            <div className="text-xs text-zinc-400">Total Sesi &amp; Konsistensi Kardio</div>
            <div className="text-sm font-bold text-zinc-100 mt-1.5">
              {logs.length} Sesi Beban •{' '}
              {logs.filter((l) => l.treadmill?.completed).length}× Treadmill
            </div>
          </div>
        </div>
      </div>

      {/* Interactive SVG 1RM Strength Chart */}
      {activeTimeline && (
        <div className="p-5 sm:p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-zinc-100">
                Grafik Kekuatan (Estimasi 1RM) per Gerakan
              </h3>
              <p className="text-xs text-zinc-400">
                1RM menggabungkan beban &amp; repetisi supaya adil membandingkan progres antar minggu.
              </p>
            </div>

            <select
              value={activeTimeline.exercise.id}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs sm:text-sm font-semibold text-zinc-100 focus:outline-none focus:border-emerald-500"
            >
              {exerciseTimelines.map((tl) => (
                <option key={tl.exercise.id} value={tl.exercise.id}>
                  {tl.exercise.name} ({tl.points.length} sesi)
                </option>
              ))}
            </select>
          </div>

          {/* Chart Visualization */}
          <div className="p-4 rounded-2xl bg-zinc-950/90 border border-zinc-800">
            {activeTimeline.points.length === 1 ? (
              <div className="py-6 text-center space-y-1">
                <div className="text-2xl font-extrabold text-emerald-400">
                  {activeTimeline.points[0].best1RM} kg{' '}
                  <span className="text-xs font-normal text-zinc-400">(Est. 1RM Awal)</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Set terbaik: {activeTimeline.points[0].topWeight}kg ×{' '}
                  {activeTimeline.points[0].topReps} rep. Catat 1 sesi lagi untuk melihat garis tren kenaikan!
                </p>
              </div>
            ) : (
              (() => {
                const pts = activeTimeline.points
                const values = pts.map((p) => p.best1RM)
                const minV = Math.min(...values) * 0.94
                const maxV = Math.max(...values) * 1.04 || 10
                const width = 560
                const height = 170
                const padX = 40
                const padY = 26

                const coords = pts.map((p, idx) => {
                  const x =
                    padX +
                    (idx / Math.max(1, pts.length - 1)) * (width - padX * 2)
                  const y =
                    height -
                    padY -
                    ((p.best1RM - minV) / Math.max(1, maxV - minV)) *
                      (height - padY * 2)
                  return { ...p, x, y }
                })

                const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ')
                const firstVal = pts[0].best1RM
                const lastVal = pts[pts.length - 1].best1RM
                const diffPct =
                  firstVal > 0
                    ? Math.round(((lastVal - firstVal) / firstVal) * 1000) / 10
                    : 0

                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-400">
                        Awal: <strong className="text-zinc-200">{firstVal} kg</strong> → Sekarang:{' '}
                        <strong className="text-emerald-400">{lastVal} kg</strong>
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold ${
                          diffPct > 0
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : diffPct < 0
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {diffPct > 0 ? `+${diffPct}% Meningkat` : diffPct < 0 ? `${diffPct}%` : 'Stabil'}
                      </span>
                    </div>

                    <svg
                      viewBox={`0 0 ${width} ${height}`}
                      className="w-full h-44 overflow-visible"
                    >
                      <line
                        x1={padX}
                        y1={height - padY}
                        x2={width - padX}
                        y2={height - padY}
                        stroke="#27272a"
                        strokeWidth="1"
                      />
                      <polyline
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePoints}
                      />
                      {coords.map((c, idx) => (
                        <g key={idx}>
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r="5"
                            fill="#10b981"
                            stroke="#09090b"
                            strokeWidth="2"
                          />
                          <text
                            x={c.x}
                            y={c.y - 10}
                            textAnchor="middle"
                            fill="#e4e4e7"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            {c.best1RM}kg
                          </text>
                          <text
                            x={c.x}
                            y={height - 6}
                            textAnchor="middle"
                            fill="#71717a"
                            fontSize="10"
                          >
                            {c.dateShort}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                )
              })()
            )}
          </div>

          {/* All Logged Exercises Status List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {exerciseTimelines.map((tl) => {
              const first = tl.points[0]
              const latest = tl.points[tl.points.length - 1]
              const delta = Math.round((latest.best1RM - first.best1RM) * 10) / 10

              return (
                <button
                  key={tl.exercise.id}
                  onClick={() => setSelectedExId(tl.exercise.id)}
                  className={`p-3 rounded-2xl border text-left transition flex items-center justify-between ${
                    activeTimeline.exercise.id === tl.exercise.id
                      ? 'bg-zinc-800/90 border-emerald-500/50'
                      : 'bg-zinc-950/70 border-zinc-800/80 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-zinc-100">
                      {tl.exercise.name}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {MUSCLE_LABELS[tl.exercise.primaryMuscle]} • Terakhir:{' '}
                      {latest.topWeight}kg × {latest.topReps}
                    </div>
                  </div>
                  <div className="text-right">
                    {tl.points.length < 2 ? (
                      <span className="text-xs text-zinc-400">Baseline</span>
                    ) : delta > 0.2 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                        <TrendingUp className="w-3.5 h-3.5" /> +{delta}kg
                      </span>
                    ) : delta < -0.5 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-400">
                        <TrendingDown className="w-3.5 h-3.5" /> {delta}kg
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-300">
                        <Minus className="w-3.5 h-3.5" /> Stabil
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Session History Feed */}
      <div className="p-5 sm:p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-bold text-zinc-100">
            Riwayat Sesi Latihan ({logs.length})
          </h3>
          <button
            onClick={() => {
              if (window.confirm('Hapus semua riwayat sesi latihan untuk mulai dari nol?')) {
                onClearAllLogs()
              }
            }}
            className="text-xs text-zinc-500 hover:text-rose-400 transition"
          >
            Kosongkan Semua Riwayat
          </button>
        </div>

        <div className="space-y-3">
          {[...chronoLogs].reverse().map((log) => {
            const d = new Date(log.dateISO)
            const formattedDate = d.toLocaleDateString('id-ID', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })

            return (
              <div
                key={log.id}
                className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-zinc-100">
                        {log.splitName}
                      </span>
                      <span className="text-xs text-zinc-400">
                        • {formattedDate} • {log.durationMinutes} mnt
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                          log.feeling === 'light'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : log.feeling === 'good'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {log.feeling === 'light' ? (
                          <span className="inline-flex items-center gap-1">
                            <Zap className="w-3 h-3" /> Enteng
                          </span>
                        ) : log.feeling === 'good' ? (
                          '🔥 Pas'
                        ) : (
                          `😮‍💨 Berat (${REASON_TEXT[log.fatigueReason]})`
                        )}
                      </span>
                      {log.prsAchieved.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 font-bold">
                          <Trophy className="w-3 h-3" /> {log.prsAchieved.length} PR
                        </span>
                      )}
                    </div>
                    {log.notes && (
                      <p className="text-xs text-zinc-400 italic mt-1">"{log.notes}"</p>
                    )}
                  </div>

                  <button
                    onClick={() => onDeleteLog(log.id)}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-900 transition"
                    title="Hapus sesi ini"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  {log.exercises.map((ex, i) => {
                    const def = catalogMap.get(ex.exerciseId)
                    const completed = ex.sets.filter((s) => s.completed)
                    if (!def || completed.length === 0) return null
                    const top = completed[0]
                    return (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300"
                      >
                        {def.name}: <strong>{top.weightKg}kg×{top.reps}</strong> ({completed.length}s)
                      </span>
                    )
                  })}
                  {log.treadmill?.completed && (
                    <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 inline-flex items-center gap-1">
                      <Footprints className="w-3 h-3" /> Treadmill {log.treadmill.durationMin}m (Inc{' '}
                      {log.treadmill.incline}%)
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
