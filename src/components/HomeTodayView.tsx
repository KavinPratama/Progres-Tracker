import React, { useMemo, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coffee,
  Dumbbell,
  Flame,
  Footprints,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { DAY_ORDER, MUSCLE_LABELS } from '../data/exercises'
import type {
  DayKey,
  ExerciseDefinition,
  SkippedDayRecord,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/gym'
import {
  auditDaySession,
  checkLiveMuscleRecovery,
  getDayKeyFromDate,
  getOverdueSplits,
  getSmartTreadmillTarget,
} from '../utils/scienceEngine'

interface HomeTodayViewProps {
  plans: WorkoutDayPlan[]
  catalog: ExerciseDefinition[]
  logs: WorkoutSessionLog[]
  skippedDays: SkippedDayRecord[]
  onStartWorkout: (dayKey: DayKey) => void
  onOpenPlanEditor: () => void
  onRecordSkipToday: (dayKey: DayKey, splitName: string, reason: string) => void
  onLoadDemoData: () => void
}

export const HomeTodayView: React.FC<HomeTodayViewProps> = ({
  plans,
  catalog,
  logs,
  skippedDays,
  onStartWorkout,
  onOpenPlanEditor,
  onRecordSkipToday,
  onLoadDemoData,
}) => {
  const todayKey = getDayKeyFromDate()
  const [selectedQuickDay, setSelectedQuickDay] = useState<DayKey>(todayKey)
  const [skipModalOpen, setSkipModalOpen] = useState(false)

  const catalogMap = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog])

  const orderedPlans = useMemo(
    () => DAY_ORDER.map((dk) => plans.find((p) => p.dayKey === dk)!).filter(Boolean),
    [plans]
  )

  const activePlan = useMemo(
    () => orderedPlans.find((p) => p.dayKey === selectedQuickDay) ?? orderedPlans[0],
    [orderedPlans, selectedQuickDay]
  )

  const sessionAudit = useMemo(
    () => auditDaySession(activePlan, catalog),
    [activePlan, catalog]
  )

  const overdueSplits = useMemo(
    () => getOverdueSplits(orderedPlans, logs),
    [orderedPlans, logs]
  )

  const liveRecovery = useMemo(
    () => checkLiveMuscleRecovery(activePlan, logs, catalog),
    [activePlan, logs, catalog]
  )

  const smartTreadmill = useMemo(
    () => getSmartTreadmillTarget(activePlan, logs),
    [activePlan, logs]
  )

  // Weekly stats (last 7 days)
  const weeklyStats = useMemo(() => {
    const now = Date.now()
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
    const recent = logs.filter((l) => now - new Date(l.dateISO).getTime() <= sevenDaysMs)
    const prCount = recent.reduce((acc, l) => acc + l.prsAchieved.length, 0)
    const cardioMin = recent.reduce(
      (acc, l) => acc + (l.treadmill?.completed ? l.treadmill.durationMin : 0),
      0
    )
    return {
      sessionsDone: recent.length,
      prCount,
      cardioMin,
    }
  }, [logs])

  const todayISO = new Date().toISOString().slice(0, 10)
  const alreadyWorkedOutToday = logs.some((l) => l.dateISO.slice(0, 10) === todayISO)
  const skippedTodayRecord = skippedDays.find((s) => s.dateISO.slice(0, 10) === todayISO)

  return (
    <div className="space-y-6">
      {/* Empty-State Quick Demo Banner for Instant Exploration */}
      {logs.length === 0 && (
        <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-zinc-900 to-sky-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Mau langsung lihat contoh grafik progres &amp; PR 3 minggu?
            </div>
            <p className="text-xs text-zinc-300">
              Kamu bisa muat data simulasi 3 minggu untuk mencoba fitur grafik &amp; auto-fill (bisa di-reset kapan saja).
            </p>
          </div>
          <button
            onClick={onLoadDemoData}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition"
          >
            Muat Contoh Data 3 Minggu
          </button>
        </div>
      )}

      {/* Weekly Snapshot Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Flame className="w-4 h-4 text-emerald-400" />
            <span>7 Hari Terakhir</span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-100 mt-1">
            {weeklyStats.sessionsDone}
            <span className="text-xs font-normal text-zinc-500"> / 5 sesi</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>Rekor Baru (PR)</span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-100 mt-1">
            {weeklyStats.prCount}
            <span className="text-xs font-normal text-zinc-500"> gerakan</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Footprints className="w-4 h-4 text-sky-400" />
            <span>Treadmill</span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-zinc-100 mt-1">
            {weeklyStats.cardioMin}
            <span className="text-xs font-normal text-zinc-500"> menit</span>
          </div>
        </div>
      </div>

      {/* Anti-Lupa Radar: Alerts when a split like Push Day was skipped & overdue */}
      {overdueSplits.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
          <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" /> Pengingat Anti-Lupa (Sesi Terlewat)
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-zinc-200">
              {overdueSplits
                .map((o) =>
                  o.daysSince === null
                    ? `${o.splitName} (belum pernah dicatat)`
                    : `${o.splitName} (${o.daysSince} hari lalu)`
                )
                .join(' • ')}{' '}
              belum tersentuh. Kalau kemarin sempat ke-skip karena capek, kamu bisa ambil sesi itu hari ini:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {overdueSplits.slice(0, 2).map((o) => (
                <button
                  key={o.dayKey}
                  onClick={() => setSelectedQuickDay(o.dayKey)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-semibold transition"
                >
                  Buka {o.splitName}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Day Switcher Ribbon */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
        {orderedPlans.map((p) => {
          const isToday = p.dayKey === todayKey
          const isSelected = p.dayKey === selectedQuickDay
          return (
            <button
              key={p.dayKey}
              onClick={() => setSelectedQuickDay(p.dayKey)}
              className={`flex-1 min-w-[68px] py-2.5 px-2 rounded-2xl border text-center transition ${
                isSelected
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-bold'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="text-[11px] uppercase tracking-wide flex items-center justify-center gap-1">
                <span>{p.shortDay}</span>
                {isToday && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-emerald-600' : 'bg-emerald-400'
                    }`}
                  />
                )}
              </div>
              <div className="text-xs truncate mt-0.5">
                {p.isRestDay ? 'Rest' : p.splitName.replace(' Day', '')}
              </div>
            </button>
          )
        })}
      </div>

      {/* Main Hero Workout Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300">
                {activePlan.dayKey === todayKey
                  ? `Jadwal Hari Ini • ${activePlan.dayLabel}`
                  : `Preview • ${activePlan.dayLabel}`}
              </span>
              {!activePlan.isRestDay && sessionAudit.warnings.length === 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Volume Aman
                </span>
              )}
              {alreadyWorkedOutToday && activePlan.dayKey === todayKey && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Selesai Hari Ini!
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-100 mt-2">
              {activePlan.splitName}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              {activePlan.focusSummary}
            </p>
          </div>

          <button
            onClick={onOpenPlanEditor}
            className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition flex items-center gap-1"
          >
            Edit / Tambah Menu <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Live Recovery Warning if muscle trained <48h ago */}
        {liveRecovery.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            ⏳ <strong>Info Pemulihan:</strong>{' '}
            {liveRecovery.map((r) => `${r.muscleLabel} (${r.hoursAgo}j lalu)`).join(', ')} belum genap 48 jam istirahat. Latih dengan beban terkontrol atau pilih hari Rest.
          </div>
        )}

        {activePlan.isRestDay ? (
          <div className="p-6 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-center space-y-3">
            <Coffee className="w-9 h-9 text-emerald-400 mx-auto" />
            <div className="text-base font-bold text-zinc-100">
              {activePlan.restActivity && activePlan.restActivity.type !== 'full_rest'
                ? `Active Recovery: ${
                    activePlan.restActivity.customLabel || activePlan.splitName.replace('Rest • ', '')
                  }`
                : 'Waktunya Otot Tumbuh & Pulih (Rest Total)'}
            </div>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              {activePlan.restActivity?.note ||
                'Hari Jumat & Minggu dirancang istirahat angkat beban agar Upper Body tidak overtrain sebelum sesi Sabtu & Senin.'}
            </p>
            {activePlan.restActivity &&
              activePlan.restActivity.type !== 'full_rest' &&
              activePlan.restActivity.durationMin > 0 && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs font-semibold">
                  <Footprints className="w-4 h-4" />
                  <span>
                    Target Aktivitas: {activePlan.restActivity.durationMin} menit
                    {activePlan.restActivity.type === 'treadmill' && activePlan.treadmill.enabled
                      ? ` • Incline ${activePlan.treadmill.incline}% • Speed ${activePlan.treadmill.speedKmh} km/j`
                      : ''}
                  </span>
                </div>
              )}
          </div>
        ) : (
          <>
            {/* Quick Exercise Preview List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span className="flex items-center gap-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />
                  {activePlan.exercises.length} Gerakan ({sessionAudit.totalSets} set kerja)
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Estimasi ~{sessionAudit.estimatedMinutes} menit
                </span>
              </div>

              <div className="grid gap-2">
                {activePlan.exercises.map((item, idx) => {
                  const def = catalogMap.get(item.exerciseId)
                  if (!def) return null
                  return (
                    <div
                      key={`${item.exerciseId}-${idx}`}
                      className="flex items-center justify-between p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800/80"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-zinc-100">
                            {def.name}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {MUSCLE_LABELS[def.primaryMuscle]} • {def.subTarget}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-bold text-emerald-400">
                          {item.targetSets} × {item.repMin}–{item.repMax}
                        </div>
                        <div className="text-[10px] text-zinc-500">{def.equipment}</div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Treadmill Finisher Pill */}
              {activePlan.treadmill.enabled && (
                <div className="flex items-center justify-between p-3 rounded-2xl bg-sky-500/10 border border-sky-500/25">
                  <div className="flex items-center gap-2.5">
                    <Footprints className="w-4 h-4 text-sky-400" />
                    <div>
                      <div className="text-xs font-bold text-sky-200">
                        Finisher Treadmill Terarah
                      </div>
                      <div className="text-[11px] text-sky-300/80">
                        Target hari ini: {smartTreadmill.durationMin} menit • Incline{' '}
                        {smartTreadmill.incline}% • Speed {smartTreadmill.speedKmh} km/j
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-sky-300">Zone 2</span>
                </div>
              )}
            </div>

            {/* Action Buttons: Start 1-Tap Workout OR Guilt-Free Fatigue Skip */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                onClick={() => onStartWorkout(activePlan.dayKey)}
                className="flex-1 py-4 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" />
                Mulai Catat Latihan (1-Tap Auto-Fill)
              </button>

              {activePlan.dayKey === todayKey && !alreadyWorkedOutToday && (
                <button
                  onClick={() => setSkipModalOpen(true)}
                  className="py-3.5 px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                >
                  <Calendar className="w-4 h-4 text-zinc-400" />
                  {skippedTodayRecord ? 'Sudah Dicatat Rest Hari Ini' : 'Lagi Capek? Skip Hari Ini'}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Guilt-free Skip Modal */}
      {skipModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
            <h3 className="text-base font-bold text-zinc-100">
              Istirahat Dulu Hari Ini? Nggak Masalah!
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Daripada memaksakan latihan saat badan drop (malah rawan cedera), pilih alasan skip supaya aplikasi tetap mengingatkan{' '}
              <strong>{activePlan.splitName}</strong> di hari berikutnya.
            </p>
            <div className="grid gap-2">
              {[
                'Kecapekan kerja / kuliah / aktivitas',
                'Kurang tidur semalam',
                'Otot masih pegal / butuh recovery ekstra',
                'Ada acara / jadwal mendadak',
              ].map((reason) => (
                <button
                  key={reason}
                  onClick={() => {
                    onRecordSkipToday(activePlan.dayKey, activePlan.splitName, reason)
                    setSkipModalOpen(false)
                  }}
                  className="p-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-left text-xs font-semibold text-zinc-200 transition"
                >
                  {reason}
                </button>
              ))}
            </div>
            <button
              onClick={() => setSkipModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-800 text-zinc-400 text-xs font-semibold"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
