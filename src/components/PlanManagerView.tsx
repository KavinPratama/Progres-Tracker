import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Dumbbell,
  Footprints,
  Info,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { DAY_ORDER, MUSCLE_LABELS } from '../data/exercises'
import type {
  DayKey,
  ExerciseDefinition,
  RestActivityType,
  WorkoutDayPlan,
} from '../types/gym'

const REST_ACTIVITY_OPTIONS: {
  type: RestActivityType
  emoji: string
  label: string
  defaultDuration: number
  defaultNote: string
}[] = [
  {
    type: 'full_rest',
    emoji: '🛋️',
    label: 'Rest Total',
    defaultDuration: 0,
    defaultNote: 'Istirahat penuh, tidur cukup, dan penuhi protein harian.',
  },
  {
    type: 'treadmill',
    emoji: '🏃',
    label: 'Treadmill',
    defaultDuration: 25,
    defaultNote: 'Jalan cepat Zone 2 santai untuk pemulihan aktif & bakar kalori.',
  },
  {
    type: 'cycling',
    emoji: '🚴',
    label: 'Sepeda Statis',
    defaultDuration: 30,
    defaultNote: 'Kayuh ritme santai, ramah sendi lutut.',
  },
  {
    type: 'running',
    emoji: '👟',
    label: 'Jogging / Lari',
    defaultDuration: 25,
    defaultNote: 'Lari santai pace ngobrol (easy run).',
  },
  {
    type: 'swimming',
    emoji: '🏊',
    label: 'Berenang',
    defaultDuration: 30,
    defaultNote: 'Kardio seluruh tubuh tanpa beban sendi.',
  },
  {
    type: 'sports',
    emoji: '🏸',
    label: 'Olahraga Lain',
    defaultDuration: 45,
    defaultNote: 'Badminton, futsal, basket, atau olahraga hobi lainnya.',
  },
  {
    type: 'stretching',
    emoji: '🧘',
    label: 'Stretching',
    defaultDuration: 15,
    defaultNote: 'Mobility & peregangan biar otot nggak kaku.',
  },
]
import {
  auditDaySession,
  auditWeeklySchedule,
  getDayKeyFromDate,
} from '../utils/scienceEngine'
import { ExercisePickerModal } from './ExercisePickerModal'

interface PlanManagerViewProps {
  plans: WorkoutDayPlan[]
  catalog: ExerciseDefinition[]
  onUpdatePlan: (updatedDay: WorkoutDayPlan) => void
  onResetDefaultPlans: () => void
  onCreateCustomExercise: (newDef: ExerciseDefinition) => void
  onStartWorkoutForDay: (dayKey: DayKey) => void
}

export const PlanManagerView: React.FC<PlanManagerViewProps> = ({
  plans,
  catalog,
  onUpdatePlan,
  onResetDefaultPlans,
  onCreateCustomExercise,
  onStartWorkoutForDay,
}) => {
  const [selectedDay, setSelectedDay] = useState<DayKey>(() => getDayKeyFromDate())
  const [pickerOpen, setPickerOpen] = useState(false)
  const [showWeeklyAudit, setShowWeeklyAudit] = useState(true)

  const catalogMap = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog])

  const orderedPlans = useMemo(
    () => DAY_ORDER.map((dk) => plans.find((p) => p.dayKey === dk)!).filter(Boolean),
    [plans]
  )

  const activeDayPlan = useMemo(
    () => orderedPlans.find((p) => p.dayKey === selectedDay) ?? orderedPlans[0],
    [orderedPlans, selectedDay]
  )

  const dayAudit = useMemo(
    () => auditDaySession(activeDayPlan, catalog),
    [activeDayPlan, catalog]
  )

  const weeklyAudit = useMemo(
    () => auditWeeklySchedule(orderedPlans, catalog),
    [orderedPlans, catalog]
  )

  const handleAddExercise = (ex: ExerciseDefinition, sets: number) => {
    const updated: WorkoutDayPlan = {
      ...activeDayPlan,
      isRestDay: false,
      exercises: [
        ...activeDayPlan.exercises,
        {
          exerciseId: ex.id,
          targetSets: sets,
          repMin: ex.repMin,
          repMax: ex.repMax,
          restSeconds: ex.restSeconds,
        },
      ],
    }
    onUpdatePlan(updated)
  }

  const handleSwapExercise = (
    oldExerciseId: string,
    newEx: ExerciseDefinition,
    sets: number
  ) => {
    const updated: WorkoutDayPlan = {
      ...activeDayPlan,
      exercises: activeDayPlan.exercises.map((item) =>
        item.exerciseId === oldExerciseId
          ? {
              exerciseId: newEx.id,
              targetSets: sets,
              repMin: newEx.repMin,
              repMax: newEx.repMax,
              restSeconds: newEx.restSeconds,
            }
          : item
      ),
    }
    onUpdatePlan(updated)
  }

  const handleChangeSets = (exerciseId: string, delta: number) => {
    const updated: WorkoutDayPlan = {
      ...activeDayPlan,
      exercises: activeDayPlan.exercises.map((item) =>
        item.exerciseId === exerciseId
          ? { ...item, targetSets: Math.max(1, Math.min(8, item.targetSets + delta)) }
          : item
      ),
    }
    onUpdatePlan(updated)
  }

  const handleRemoveExercise = (exerciseId: string) => {
    const updated: WorkoutDayPlan = {
      ...activeDayPlan,
      exercises: activeDayPlan.exercises.filter((item) => item.exerciseId !== exerciseId),
    }
    onUpdatePlan(updated)
  }

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= activeDayPlan.exercises.length) return
    const list = [...activeDayPlan.exercises]
    const [moved] = list.splice(index, 1)
    list.splice(targetIdx, 0, moved)
    onUpdatePlan({ ...activeDayPlan, exercises: list })
  }

  const handleToggleRestDay = () => {
    const nextIsRest = !activeDayPlan.isRestDay
    onUpdatePlan({
      ...activeDayPlan,
      isRestDay: nextIsRest,
      restActivity: nextIsRest
        ? activeDayPlan.restActivity ?? {
            type: 'full_rest',
            durationMin: 0,
            note: 'Istirahat penuh, tidur cukup, dan penuhi protein.',
          }
        : activeDayPlan.restActivity,
    })
  }

  const handleSelectRestActivity = (type: RestActivityType) => {
    const preset = REST_ACTIVITY_OPTIONS.find((o) => o.type === type)!
    onUpdatePlan({
      ...activeDayPlan,
      isRestDay: true,
      splitName: type === 'full_rest' ? 'Full Rest' : `Rest • ${preset.label}`,
      restActivity: {
        type,
        customLabel: type === 'sports' ? activeDayPlan.restActivity?.customLabel ?? 'Badminton' : undefined,
        durationMin: preset.defaultDuration,
        note: preset.defaultNote,
      },
      treadmill:
        type === 'treadmill'
          ? { ...activeDayPlan.treadmill, enabled: true, durationMin: preset.defaultDuration }
          : { ...activeDayPlan.treadmill, enabled: false },
    })
  }

  const handleTreadmillChange = (
    field: 'enabled' | 'durationMin' | 'incline' | 'speedKmh',
    value: boolean | number
  ) => {
    onUpdatePlan({
      ...activeDayPlan,
      treadmill: {
        ...activeDayPlan.treadmill,
        [field]: value,
      },
    })
  }

  return (
    <div className="space-y-6">
      {/* Top Header & Weekly Overtrain Status Banner */}
      <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-zinc-100">
                Menu &amp; Jadwal Latihan (Opsi A)
              </h2>
              {weeklyAudit.overallStatus === 'safe' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <ShieldCheck className="w-3.5 h-3.5" /> Bebas Overtrain
                </span>
              ) : weeklyAudit.overallStatus === 'warning' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <AlertTriangle className="w-3.5 h-3.5" /> Volume Tinggi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  <ShieldAlert className="w-3.5 h-3.5" /> Risiko Overtrain!
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              Kustomisasi gerakan sesukamu — sistem otomatis memperingatkan jika ada otot/sudut kembar atau volume berlebih.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowWeeklyAudit((v) => !v)}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition"
            >
              {showWeeklyAudit ? 'Sembunyikan Audit Mingguan' : 'Lihat Audit Volume Mingguan'}
            </button>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Kembalikan semua menu Senin–Minggu ke setelan riset awal Opsi A?'
                  )
                ) {
                  onResetDefaultPlans()
                }
              }}
              className="px-3 py-2 rounded-xl bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-medium transition flex items-center gap-1.5"
              title="Reset ke Opsi A Default"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
          </div>
        </div>

        {/* Recovery <48h conflicts across consecutive days */}
        {weeklyAudit.recoveryConflicts.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-1.5">
            <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> Konflik Pemulihan &lt;48 Jam Terdeteksi di Jadwal!
            </div>
            {weeklyAudit.recoveryConflicts.map((c, idx) => (
              <p key={idx} className="text-xs text-rose-200/90">
                • {c.detail}
              </p>
            ))}
          </div>
        )}

        {/* Weekly Muscle Volume Meter */}
        {showWeeklyAudit && (
          <div className="pt-2 border-t border-zinc-800/80">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-zinc-300">
                Audit Volume Otot Mingguan ({weeklyAudit.trainingDaysCount} hari latihan •{' '}
                {weeklyAudit.totalWeeklySets} total set)
              </span>
              <span className="text-[11px] text-zinc-400">
                Target Riset Hipertrofi: 10–18 set efektif/minggu
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {weeklyAudit.muscles.map((m) => {
                const barPercent = Math.min(100, Math.round((m.effectiveSets / 20) * 100))
                const colorClass =
                  m.zone === 'overtrain'
                    ? 'bg-rose-500 text-rose-300 border-rose-500/40'
                    : m.zone === 'high'
                    ? 'bg-amber-400 text-amber-300 border-amber-500/40'
                    : m.zone === 'optimal'
                    ? 'bg-emerald-500 text-emerald-300 border-zinc-800'
                    : m.zone === 'mev'
                    ? 'bg-sky-400 text-sky-300 border-zinc-800'
                    : 'bg-zinc-600 text-zinc-400 border-zinc-800'

                return (
                  <div
                    key={m.muscle}
                    className={`p-2.5 rounded-xl bg-zinc-950/80 border ${
                      colorClass.split(' ')[2]
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-200 truncate">
                        {m.label.split(' ')[0]}
                      </span>
                      <span className={`font-bold ${colorClass.split(' ')[1]}`}>
                        {m.effectiveSets}s
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-800 mt-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${colorClass.split(' ')[0]}`}
                        style={{ width: `${barPercent}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-1 flex justify-between">
                      <span>{m.frequencyDays}x/mgg</span>
                      <span>
                        {m.zone === 'optimal'
                          ? 'Optimal'
                          : m.zone === 'mev'
                          ? 'Cukup'
                          : m.zone === 'overtrain'
                          ? 'Over!'
                          : m.zone === 'high'
                          ? 'Tinggi'
                          : 'Rendah'}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* 7-Day Selector Tabs */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {orderedPlans.map((plan) => {
          const isSelected = plan.dayKey === activeDayPlan.dayKey
          const isToday = plan.dayKey === getDayKeyFromDate()
          return (
            <button
              key={plan.dayKey}
              onClick={() => setSelectedDay(plan.dayKey)}
              className={`p-2.5 sm:p-3 rounded-2xl border text-left transition relative ${
                isSelected
                  ? 'bg-emerald-500/15 border-emerald-500 text-zinc-100 shadow-lg shadow-emerald-500/5'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              {isToday && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400" />
              )}
              <div className="text-xs font-bold">{plan.shortDay}</div>
              <div className="text-[11px] truncate mt-0.5 font-medium text-zinc-300">
                {plan.isRestDay ? 'Rest' : plan.splitName.replace(' Day', '')}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">
                {plan.isRestDay ? 'Pemulihan' : `${plan.exercises.length} gerakan`}
              </div>
            </button>
          )
        })}
      </div>

      {/* Selected Day Detail Card */}
      <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-800">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-xs font-bold text-emerald-400">
                {activeDayPlan.dayLabel}
              </span>
              <input
                type="text"
                value={activeDayPlan.splitName}
                onChange={(e) =>
                  onUpdatePlan({ ...activeDayPlan, splitName: e.target.value })
                }
                className="bg-transparent text-lg sm:text-xl font-bold text-zinc-100 border-b border-transparent hover:border-zinc-700 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <p className="text-xs text-zinc-400 mt-1">{activeDayPlan.focusSummary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleToggleRestDay}
              className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-300 transition"
            >
              {activeDayPlan.isRestDay ? 'Ubah Jadi Hari Latihan' : 'Jadikan Hari Rest'}
            </button>
            {!activeDayPlan.isRestDay && (
              <>
                <button
                  onClick={() => setPickerOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Tambah Gerakan
                </button>
                <button
                  onClick={() => onStartWorkoutForDay(activeDayPlan.dayKey)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Mulai Sesi Ini
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Session Warnings (if user overrode and added redundant/excessive sets) */}
        {!activeDayPlan.isRestDay && dayAudit.warnings.length > 0 && (
          <div className="space-y-2">
            {dayAudit.warnings.map((w, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs ${
                  w.severity === 'danger'
                    ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                    : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>{w.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Session Muscle Breakdown Pills */}
        {!activeDayPlan.isRestDay && dayAudit.muscleSummaries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-400 flex items-center gap-1 mr-1">
              <Clock className="w-3.5 h-3.5" /> ~{dayAudit.estimatedMinutes} mnt ({dayAudit.totalSets} set):
            </span>
            {dayAudit.muscleSummaries.map((ms) => (
              <span
                key={ms.muscle}
                className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                  ms.status === 'junk_volume'
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : ms.status === 'high'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                }`}
              >
                {ms.label.split(' ')[0]}: <strong>{ms.directSets}</strong> set
                {ms.effectiveSets > ms.directSets ? ` (${ms.effectiveSets} eff)` : ''}
              </span>
            ))}
          </div>
        )}

        {/* Exercise Cards or Rest / Cardio Activity Selector */}
        {activeDayPlan.isRestDay ? (
          <div className="p-5 rounded-2xl bg-zinc-950/70 border border-zinc-800/80 space-y-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-zinc-100">
                  Pilih Aktivitas Hari Rest ({activeDayPlan.dayLabel})
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Kamu bisa pilih istirahat total atau isi dengan kardio ringan / olahraga hobi.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {REST_ACTIVITY_OPTIONS.map((opt) => {
                const currentType = activeDayPlan.restActivity?.type ?? 'full_rest'
                const isSelected = currentType === opt.type
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => handleSelectRestActivity(opt.type)}
                    className={`p-3 rounded-xl border text-left transition ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 font-bold'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-lg">{opt.emoji}</div>
                    <div className="text-xs mt-1">{opt.label}</div>
                  </button>
                )
              })}
            </div>

            {activeDayPlan.restActivity && activeDayPlan.restActivity.type !== 'full_rest' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800/70">
                {activeDayPlan.restActivity.type === 'sports' && (
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Nama Olahraga (misal: Badminton, Futsal)
                    </label>
                    <input
                      type="text"
                      value={activeDayPlan.restActivity.customLabel ?? ''}
                      onChange={(e) =>
                        onUpdatePlan({
                          ...activeDayPlan,
                          splitName: `Rest • ${e.target.value || 'Olahraga'}`,
                          restActivity: {
                            ...activeDayPlan.restActivity!,
                            customLabel: e.target.value,
                          },
                        })
                      }
                      placeholder="Badminton / Futsal / Basket"
                      className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Target Durasi (menit)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={activeDayPlan.restActivity.durationMin}
                    onChange={(e) =>
                      onUpdatePlan({
                        ...activeDayPlan,
                        restActivity: {
                          ...activeDayPlan.restActivity!,
                          durationMin: Number(e.target.value),
                        },
                      })
                    }
                    className="w-32 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-bold text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {activeDayPlan.exercises.map((item, idx) => {
              const def = catalogMap.get(item.exerciseId)
              if (!def) return null

              // Check if this exercise shares pattern with another exercise in same day
              const hasDuplicatePattern =
                activeDayPlan.exercises.filter(
                  (other) =>
                    catalogMap.get(other.exerciseId)?.movementPattern === def.movementPattern
                ).length > 1

              return (
                <div
                  key={`${item.exerciseId}-${idx}`}
                  className={`p-4 rounded-2xl bg-zinc-950/80 border transition ${
                    hasDuplicatePattern
                      ? 'border-amber-500/40'
                      : 'border-zinc-800/90 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-[210px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-bold inline-flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <h4 className="font-bold text-sm sm:text-base text-zinc-100">
                          {def.name}
                        </h4>
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                          {MUSCLE_LABELS[def.primaryMuscle]} • {def.subTarget}
                        </span>
                        {hasDuplicatePattern && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            Pola Kembar!
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 pl-8 flex items-start gap-1.5">
                        <Info className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                        <span>{def.scienceNote}</span>
                      </p>
                    </div>

                    {/* Controls: Sets, Reps, Reorder, Delete */}
                    <div className="flex items-center gap-2 pl-8 sm:pl-0">
                      <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-1">
                        <button
                          onClick={() => handleChangeSets(item.exerciseId, -1)}
                          className="w-6 h-6 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs"
                        >
                          -
                        </button>
                        <div className="px-1.5 text-center">
                          <span className="text-xs font-bold text-zinc-100">
                            {item.targetSets} set
                          </span>
                          <span className="text-[11px] text-zinc-400 block">
                            {item.repMin}–{item.repMax} rep
                          </span>
                        </div>
                        <button
                          onClick={() => handleChangeSets(item.exerciseId, 1)}
                          className="w-6 h-6 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs"
                        >
                          +
                        </button>
                      </div>

                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => handleMoveExercise(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                          title="Geser Naik"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleMoveExercise(idx, 1)}
                          disabled={idx === activeDayPlan.exercises.length - 1}
                          className="p-1 rounded-lg bg-zinc-900 text-zinc-400 hover:text-zinc-200 disabled:opacity-30"
                          title="Geser Turun"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        onClick={() => handleRemoveExercise(item.exerciseId)}
                        className="p-2 rounded-xl bg-zinc-900 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition"
                        title="Hapus dari menu"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}

            <button
              onClick={() => setPickerOpen(true)}
              className="w-full py-3.5 rounded-2xl border border-dashed border-zinc-700 hover:border-emerald-500/60 bg-zinc-950/40 hover:bg-emerald-500/5 text-zinc-300 hover:text-emerald-300 text-xs font-semibold transition flex items-center justify-center gap-2"
            >
              <Dumbbell className="w-4 h-4" /> + Tambah / Eksplor Gerakan (Dicek Otomatis Anti Over-Stimulus)
            </button>
          </div>
        )}

        {/* Treadmill Finisher Settings */}
        <div className="p-4 rounded-2xl bg-zinc-950/90 border border-zinc-800/90 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Footprints className="w-4 h-4 text-sky-400" />
              <span className="text-sm font-bold text-zinc-100">
                Target Treadmill Finisher ({activeDayPlan.dayLabel})
              </span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={activeDayPlan.treadmill.enabled}
                onChange={(e) => handleTreadmillChange('enabled', e.target.checked)}
                className="accent-emerald-500 w-4 h-4 rounded"
              />
              Aktifkan Target
            </label>
          </div>

          {activeDayPlan.treadmill.enabled && (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                  <label className="block text-[11px] text-zinc-400">Durasi (menit)</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={activeDayPlan.treadmill.durationMin}
                    onChange={(e) =>
                      handleTreadmillChange('durationMin', Number(e.target.value))
                    }
                    className="w-full bg-transparent text-base font-bold text-zinc-100 focus:outline-none mt-0.5"
                  />
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                  <label className="block text-[11px] text-zinc-400">Incline (%)</label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={15}
                    value={activeDayPlan.treadmill.incline}
                    onChange={(e) =>
                      handleTreadmillChange('incline', Number(e.target.value))
                    }
                    className="w-full bg-transparent text-base font-bold text-zinc-100 focus:outline-none mt-0.5"
                  />
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                  <label className="block text-[11px] text-zinc-400">Speed (km/j)</label>
                  <input
                    type="number"
                    step={0.1}
                    min={2}
                    max={16}
                    value={activeDayPlan.treadmill.speedKmh}
                    onChange={(e) =>
                      handleTreadmillChange('speedKmh', Number(e.target.value))
                    }
                    className="w-full bg-transparent text-base font-bold text-zinc-100 focus:outline-none mt-0.5"
                  />
                </div>
              </div>
              <p className="text-xs text-zinc-400">{activeDayPlan.treadmill.goalNote}</p>
            </>
          )}
        </div>
      </div>

      {/* Smart Exercise Picker Modal */}
      <ExercisePickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        dayPlan={activeDayPlan}
        allPlans={orderedPlans}
        catalog={catalog}
        onAddExercise={handleAddExercise}
        onSwapExercise={handleSwapExercise}
        onCreateCustomExercise={onCreateCustomExercise}
      />
    </div>
  )
}
