import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Flame,
  Footprints,
  Plus,
  Sparkles,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react'
import { MUSCLE_LABELS } from '../data/exercises'
import type {
  ExerciseDefinition,
  FatigueReason,
  LoggedExercise,
  SessionFeeling,
  TreadmillLog,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/gym'
import {
  checkLiveMuscleRecovery,
  estimate1RM,
  getLastExercisePerformance,
  getSmartTreadmillTarget,
} from '../utils/scienceEngine'
import { ExercisePickerModal } from './ExercisePickerModal'

interface ActiveWorkoutViewProps {
  dayPlan: WorkoutDayPlan
  allPlans: WorkoutDayPlan[]
  catalog: ExerciseDefinition[]
  logs: WorkoutSessionLog[]
  onFinishSession: (session: WorkoutSessionLog) => void
  onCancelSession: () => void
  onCreateCustomExercise: (newDef: ExerciseDefinition) => void
}

const FATIGUE_LABELS: { key: FatigueReason; label: string }[] = [
  { key: 'fit_optimal', label: 'Tidur & Makan Aman' },
  { key: 'tidur_kurang', label: 'Kurang Tidur' },
  { key: 'kerja_capek', label: 'Capek Aktivitas / Kerja' },
  { key: 'makan_kurang', label: 'Belum Makan / Energi Kosong' },
  { key: 'doms_belum_pulih', label: 'Otot Masih Pegal (DOMS)' },
]

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  dayPlan,
  allPlans,
  catalog,
  logs,
  onFinishSession,
  onCancelSession,
  onCreateCustomExercise,
}) => {
  const catalogMap = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog])

  // Track active session exercises (initialized from dayPlan, auto-filled from last session!)
  const [sessionPlan, setSessionPlan] = useState<WorkoutDayPlan>(dayPlan)
  const [loggedExercises, setLoggedExercises] = useState<LoggedExercise[]>(() => {
    return dayPlan.exercises.map((item) => {
      const def = catalog.find((c) => c.id === item.exerciseId)
      const lastPerf = getLastExercisePerformance(item.exerciseId, logs)

      const sets = Array.from({ length: item.targetSets }, (_, idx) => {
        const prevSet = lastPerf?.sets[idx] ?? lastPerf?.sets[lastPerf.sets.length - 1]
        return {
          setNumber: idx + 1,
          weightKg: prevSet ? prevSet.weightKg : def?.defaultWeightKg ?? 20,
          reps: prevSet ? prevSet.reps : item.repMin,
          completed: false,
        }
      })

      return {
        exerciseId: item.exerciseId,
        sets,
      }
    })
  })

  const smartTreadmill = useMemo(
    () => getSmartTreadmillTarget(dayPlan, logs),
    [dayPlan, logs]
  )

  const [treadmillLog, setTreadmillLog] = useState<TreadmillLog>({
    completed: false,
    durationMin: smartTreadmill.durationMin,
    incline: smartTreadmill.incline,
    speedKmh: smartTreadmill.speedKmh,
  })

  const [feeling, setFeeling] = useState<SessionFeeling>('good')
  const [fatigueReason, setFatigueReason] = useState<FatigueReason>('fit_optimal')
  const [notes, setNotes] = useState('')
  const [startedAt] = useState<number>(() => Date.now())
  const [elapsedMin, setElapsedMin] = useState<number>(1)

  // Auto Rest Timer
  const [restRemaining, setRestRemaining] = useState<number>(0)
  const [pickerOpen, setPickerOpen] = useState<boolean>(false)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedMin(Math.max(1, Math.round((Date.now() - startedAt) / 60000)))
    }, 15000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  useEffect(() => {
    if (restRemaining <= 0) return
    const interval = window.setInterval(() => {
      setRestRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [restRemaining])

  const liveRecoveryAlerts = useMemo(
    () => checkLiveMuscleRecovery(sessionPlan, logs, catalog),
    [sessionPlan, logs, catalog]
  )

  const updateSetValue = (
    exIdx: number,
    setIdx: number,
    field: 'weightKg' | 'reps',
    delta: number
  ) => {
    setLoggedExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex
        return {
          ...ex,
          sets: ex.sets.map((s, j) => {
            if (j !== setIdx) return s
            const nextVal =
              field === 'weightKg'
                ? Math.max(0, Math.round((s.weightKg + delta) * 10) / 10)
                : Math.max(1, s.reps + delta)
            return { ...s, [field]: nextVal }
          }),
        }
      })
    )
  }

  const setDirectInput = (
    exIdx: number,
    setIdx: number,
    field: 'weightKg' | 'reps',
    raw: string
  ) => {
    const num = Number(raw)
    if (Number.isNaN(num) || num < 0) return
    setLoggedExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, [field]: num } : s)),
        }
      })
    )
  }

  const toggleSetComplete = (exIdx: number, setIdx: number) => {
    const exId = loggedExercises[exIdx].exerciseId
    const planItem = sessionPlan.exercises.find((e) => e.exerciseId === exId)
    const def = catalogMap.get(exId)
    const restSec = planItem?.restSeconds ?? def?.restSeconds ?? 90

    setLoggedExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex
        return {
          ...ex,
          sets: ex.sets.map((s, j) => {
            if (j !== setIdx) return s
            const becomingCompleted = !s.completed
            if (becomingCompleted) {
              setRestRemaining(restSec)
            }
            return { ...s, completed: becomingCompleted }
          }),
        }
      })
    )
  }

  const addExtraSet = (exIdx: number) => {
    setLoggedExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex
        const last = ex.sets[ex.sets.length - 1] ?? { weightKg: 20, reps: 10 }
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              setNumber: ex.sets.length + 1,
              weightKg: last.weightKg,
              reps: last.reps,
              completed: false,
            },
          ],
        }
      })
    )
  }

  const handleAddMidSessionExercise = (ex: ExerciseDefinition, setsCount: number) => {
    const lastPerf = getLastExercisePerformance(ex.id, logs)
    const newSets = Array.from({ length: setsCount }, (_, idx) => {
      const prev = lastPerf?.sets[idx] ?? lastPerf?.sets[lastPerf.sets.length - 1]
      return {
        setNumber: idx + 1,
        weightKg: prev ? prev.weightKg : ex.defaultWeightKg,
        reps: prev ? prev.reps : ex.repMin,
        completed: false,
      }
    })
    setLoggedExercises((prev) => [...prev, { exerciseId: ex.id, sets: newSets }])
    setSessionPlan((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        {
          exerciseId: ex.id,
          targetSets: setsCount,
          repMin: ex.repMin,
          repMax: ex.repMax,
          restSeconds: ex.restSeconds,
        },
      ],
    }))
  }

  const handleSwapMidSessionExercise = (
    oldId: string,
    newEx: ExerciseDefinition,
    setsCount: number
  ) => {
    const lastPerf = getLastExercisePerformance(newEx.id, logs)
    const newSets = Array.from({ length: setsCount }, (_, idx) => {
      const prev = lastPerf?.sets[idx] ?? lastPerf?.sets[lastPerf.sets.length - 1]
      return {
        setNumber: idx + 1,
        weightKg: prev ? prev.weightKg : newEx.defaultWeightKg,
        reps: prev ? prev.reps : newEx.repMin,
        completed: false,
      }
    })

    setLoggedExercises((prev) =>
      prev.map((item) =>
        item.exerciseId === oldId ? { exerciseId: newEx.id, sets: newSets } : item
      )
    )
    setSessionPlan((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) =>
        item.exerciseId === oldId
          ? {
              exerciseId: newEx.id,
              targetSets: setsCount,
              repMin: newEx.repMin,
              repMax: newEx.repMax,
              restSeconds: newEx.restSeconds,
            }
          : item
      ),
    }))
  }

  // Live PR & Completed Sets counter
  const { totalSetsCount, completedSetsCount, livePRIds } = useMemo(() => {
    let total = 0
    let done = 0
    const prIds: string[] = []

    for (const ex of loggedExercises) {
      total += ex.sets.length
      const completed = ex.sets.filter((s) => s.completed)
      done += completed.length

      if (completed.length > 0) {
        const lastPerf = getLastExercisePerformance(ex.exerciseId, logs)
        const sessionBest1RM = Math.max(
          ...completed.map((s) => estimate1RM(s.weightKg, s.reps))
        )
        if (lastPerf && sessionBest1RM > lastPerf.allTimeBest1RM) {
          prIds.push(ex.exerciseId)
        }
      }
    }
    return { totalSetsCount: total, completedSetsCount: done, livePRIds: prIds }
  }, [loggedExercises, logs])

  const handleSaveWorkout = () => {
    if (completedSetsCount === 0 && !treadmillLog.completed) {
      if (
        !window.confirm(
          'Belum ada set yang dicentang selesai. Centang semua set otomatis lalu simpan?'
        )
      ) {
        return
      }
    }

    const finalizedExercises =
      completedSetsCount === 0 && !treadmillLog.completed
        ? loggedExercises.map((ex) => ({
            ...ex,
            sets: ex.sets.map((s) => ({ ...s, completed: true })),
          }))
        : loggedExercises

    const prsAchieved: string[] = []
    for (const ex of finalizedExercises) {
      const done = ex.sets.filter((s) => s.completed)
      if (done.length === 0) continue
      const lastPerf = getLastExercisePerformance(ex.exerciseId, logs)
      const bestToday = Math.max(...done.map((s) => estimate1RM(s.weightKg, s.reps)))
      if (lastPerf && bestToday > lastPerf.allTimeBest1RM) {
        prsAchieved.push(ex.exerciseId)
      }
    }

    const newLog: WorkoutSessionLog = {
      id: `session-${Date.now()}`,
      dateISO: new Date().toISOString(),
      dayKey: dayPlan.dayKey,
      splitName: dayPlan.splitName,
      durationMinutes: Math.max(15, elapsedMin),
      feeling,
      fatigueReason: feeling === 'heavy' ? fatigueReason : 'fit_optimal',
      notes: notes.trim() || undefined,
      exercises: finalizedExercises,
      treadmill: dayPlan.treadmill.enabled ? treadmillLog : undefined,
      prsAchieved,
    }

    onFinishSession(newLog)
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Sticky Top Live Session Bar */}
      <div className="sticky top-2 z-30 p-4 rounded-2xl bg-zinc-900/95 backdrop-blur-md border border-zinc-800 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-base sm:text-lg font-bold text-zinc-100">
              {dayPlan.splitName} ({dayPlan.dayLabel})
            </h2>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            {completedSetsCount}/{totalSetsCount} set selesai • {elapsedMin} mnt berjalan
            {livePRIds.length > 0 && (
              <span className="ml-2 text-amber-300 font-semibold">
                🏆 {livePRIds.length} PR Baru!
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {restRemaining > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
              <Timer className="w-4 h-4 animate-spin" />
              <span>Rest {formatTimer(restRemaining)}</span>
              <button
                onClick={() => setRestRemaining((r) => r + 15)}
                className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200"
              >
                +15s
              </button>
              <button
                onClick={() => setRestRemaining(0)}
                className="text-zinc-400 hover:text-zinc-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            onClick={() => {
              if (window.confirm('Batalkan sesi latihan ini?')) {
                onCancelSession()
              }
            }}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold"
          >
            Batal
          </button>
        </div>
      </div>

      {/* Live <48h Recovery Alert if muscle was trained yesterday */}
      {liveRecoveryAlerts.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-1">
          <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Peringatan Pemulihan Otot (&lt;48 Jam)
          </div>
          {liveRecoveryAlerts.map((a, i) => (
            <p key={i} className="text-xs text-amber-100/90">
              • <strong>{a.muscleLabel}</strong> baru dilatih {a.hoursAgo} jam lalu ({a.fromSplit}). Sisakan 2 repetisi cadangan (RIR 2) atau kurangi 1 set bila terasa kaku.
            </p>
          ))}
        </div>
      )}

      {/* 1-Tap Exercise Cards */}
      <div className="space-y-4">
        {loggedExercises.map((loggedEx, exIdx) => {
          const def = catalogMap.get(loggedEx.exerciseId)
          if (!def) return null
          const planItem = sessionPlan.exercises.find(
            (e) => e.exerciseId === loggedEx.exerciseId
          )
          const lastPerf = getLastExercisePerformance(loggedEx.exerciseId, logs)
          const isPR = livePRIds.includes(loggedEx.exerciseId)

          return (
            <div
              key={`${loggedEx.exerciseId}-${exIdx}`}
              className={`p-4 sm:p-5 rounded-3xl bg-zinc-900 border transition space-y-3.5 ${
                isPR ? 'border-amber-400/60 shadow-lg shadow-amber-500/5' : 'border-zinc-800'
              }`}
            >
              {/* Card Title + Previous Benchmark */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-zinc-800 text-emerald-400">
                      #{exIdx + 1}
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-zinc-100">
                      {def.name}
                    </h3>
                    {isPR && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                        <Trophy className="w-3 h-3" /> PR Baru!
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    {MUSCLE_LABELS[def.primaryMuscle]} ({def.subTarget}) • Target{' '}
                    {planItem ? `${planItem.repMin}–${planItem.repMax}` : `${def.repMin}–${def.repMax}`} rep
                  </div>
                </div>
              </div>

              {/* Last Session Reference Banner */}
              {lastPerf ? (
                <div className="p-3 rounded-2xl bg-zinc-950/90 border border-zinc-800/90 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-zinc-300">
                    <span className="text-zinc-500">Sesi lalu: </span>
                    <strong>
                      {lastPerf.sets.map((s) => `${s.weightKg}kg×${s.reps}`).join(', ')}
                    </strong>
                  </div>
                  <div className="text-emerald-400 font-medium flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lastPerf.suggestionText}</span>
                  </div>
                </div>
              ) : (
                <div className="px-3 py-2 rounded-xl bg-zinc-950/70 border border-zinc-800/60 text-xs text-zinc-400">
                  Sesi perdana gerakan ini — angka otomatis terisi estimasi awal, tinggal sesuaikan dengan `+`/`-` lalu centang!
                </div>
              )}

              {/* Set Rows: Thumb-friendly 1-tap controls */}
              <div className="space-y-2">
                {loggedEx.sets.map((s, setIdx) => (
                  <div
                    key={s.setNumber}
                    className={`grid grid-cols-[36px_1fr_1fr_48px] sm:grid-cols-[44px_1fr_1fr_56px] items-center gap-2 p-2 rounded-2xl border transition ${
                      s.completed
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-zinc-950/80 border-zinc-800/80'
                    }`}
                  >
                    {/* Set Number */}
                    <div className="text-center text-xs font-bold text-zinc-400">
                      S{s.setNumber}
                    </div>

                    {/* Weight (kg) Stepper */}
                    <div className="flex items-center justify-between bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                      <button
                        type="button"
                        onClick={() => updateSetValue(exIdx, setIdx, 'weightKg', -2.5)}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-sm"
                      >
                        -
                      </button>
                      <div className="text-center">
                        <input
                          type="number"
                          step="0.5"
                          value={s.weightKg}
                          onChange={(e) =>
                            setDirectInput(exIdx, setIdx, 'weightKg', e.target.value)
                          }
                          className="w-12 sm:w-14 text-center bg-transparent text-sm font-bold text-zinc-100 focus:outline-none"
                        />
                        <span className="text-[10px] text-zinc-500 block -mt-1">kg</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateSetValue(exIdx, setIdx, 'weightKg', 2.5)}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-sm"
                      >
                        +
                      </button>
                    </div>

                    {/* Reps Stepper */}
                    <div className="flex items-center justify-between bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                      <button
                        type="button"
                        onClick={() => updateSetValue(exIdx, setIdx, 'reps', -1)}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-sm"
                      >
                        -
                      </button>
                      <div className="text-center">
                        <input
                          type="number"
                          value={s.reps}
                          onChange={(e) =>
                            setDirectInput(exIdx, setIdx, 'reps', e.target.value)
                          }
                          className="w-10 sm:w-12 text-center bg-transparent text-sm font-bold text-zinc-100 focus:outline-none"
                        />
                        <span className="text-[10px] text-zinc-500 block -mt-1">rep</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateSetValue(exIdx, setIdx, 'reps', 1)}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-sm"
                      >
                        +
                      </button>
                    </div>

                    {/* 1-Tap Checkmark Button */}
                    <button
                      type="button"
                      onClick={() => toggleSetComplete(exIdx, setIdx)}
                      className={`h-10 sm:h-11 rounded-xl flex items-center justify-center transition font-bold ${
                        s.completed
                          ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                          : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                      }`}
                      title="Centang selesai set"
                    >
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => addExtraSet(exIdx)}
                  className="text-xs font-semibold text-zinc-400 hover:text-zinc-200 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah 1 Set
                </button>
                <span className="text-[11px] text-zinc-500">
                  Est. 1RM tertinggi:{' '}
                  <strong className="text-zinc-300">
                    {Math.max(
                      0,
                      ...loggedEx.sets.map((s) => estimate1RM(s.weightKg, s.reps))
                    )}{' '}
                    kg
                  </strong>
                </span>
              </div>
            </div>
          )
        })}

        {/* Add / Swap Exercise Mid-Workout (Protected by Over-Stimulus Detector!) */}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full py-3.5 rounded-2xl border border-dashed border-zinc-700 hover:border-emerald-500/50 text-xs font-semibold text-zinc-300 hover:text-emerald-300 transition flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Tambah / Tukar Gerakan di Sesi Ini (Dicek Anti Over-Stimulus)
        </button>
      </div>

      {/* Treadmill Finisher Card */}
      {dayPlan.treadmill.enabled && (
        <div
          className={`p-5 rounded-3xl border transition space-y-3.5 ${
            treadmillLog.completed
              ? 'bg-sky-500/10 border-sky-500/40'
              : 'bg-zinc-900 border-zinc-800'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Footprints className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-bold text-zinc-100">
                  Finisher Treadmill (Biar Nggak Bingung Target!)
                </h3>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">{dayPlan.treadmill.goalNote}</p>
              {smartTreadmill.progressionBadge && (
                <span className="inline-block mt-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  📈 Target Naik Otomatis: {smartTreadmill.progressionBadge}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setTreadmillLog((prev) => ({ ...prev, completed: !prev.completed }))
              }
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                treadmillLog.completed
                  ? 'bg-sky-400 text-zinc-950'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {treadmillLog.completed ? 'Treadmill Selesai!' : 'Centang Selesai Treadmill'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-center">
              <div className="text-[11px] text-zinc-400">Durasi</div>
              <div className="flex items-center justify-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() =>
                    setTreadmillLog((p) => ({
                      ...p,
                      durationMin: Math.max(5, p.durationMin - 2),
                    }))
                  }
                  className="w-6 h-6 rounded bg-zinc-800 text-xs font-bold"
                >
                  -
                </button>
                <span className="text-sm font-bold text-zinc-100">
                  {treadmillLog.durationMin}m
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTreadmillLog((p) => ({ ...p, durationMin: p.durationMin + 2 }))
                  }
                  className="w-6 h-6 rounded bg-zinc-800 text-xs font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-center">
              <div className="text-[11px] text-zinc-400">Incline</div>
              <div className="flex items-center justify-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() =>
                    setTreadmillLog((p) => ({
                      ...p,
                      incline: Math.max(0, Math.round((p.incline - 0.5) * 10) / 10),
                    }))
                  }
                  className="w-6 h-6 rounded bg-zinc-800 text-xs font-bold"
                >
                  -
                </button>
                <span className="text-sm font-bold text-zinc-100">
                  {treadmillLog.incline}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTreadmillLog((p) => ({
                      ...p,
                      incline: Math.round((p.incline + 0.5) * 10) / 10,
                    }))
                  }
                  className="w-6 h-6 rounded bg-zinc-800 text-xs font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-center">
              <div className="text-[11px] text-zinc-400">Speed</div>
              <div className="flex items-center justify-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() =>
                    setTreadmillLog((p) => ({
                      ...p,
                      speedKmh: Math.max(2, Math.round((p.speedKmh - 0.2) * 10) / 10),
                    }))
                  }
                  className="w-6 h-6 rounded bg-zinc-800 text-xs font-bold"
                >
                  -
                </button>
                <span className="text-sm font-bold text-zinc-100">
                  {treadmillLog.speedKmh}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setTreadmillLog((p) => ({
                      ...p,
                      speedKmh: Math.round((p.speedKmh + 0.2) * 10) / 10,
                    }))
                  }
                  className="w-6 h-6 rounded bg-zinc-800 text-xs font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1-Tap Session Feeling Check (Solves "kadang 1 sesi enteng, kadang susah") */}
      <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
        <div>
          <h3 className="text-base font-bold text-zinc-100">
            Gimana Rasa Sesi Hari Ini? (1-Tap)
          </h3>
          <p className="text-xs text-zinc-400">
            Biar aplikasi tahu pola kenapa di hari tertentu latihanmu terasa enteng atau berat.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setFeeling('light')}
            className={`p-3 rounded-2xl border text-center transition ${
              feeling === 'light'
                ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 font-bold'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Zap className="w-5 h-5 mx-auto mb-1 text-emerald-400" />
            <div className="text-xs">Enteng &amp; Kuat</div>
          </button>

          <button
            type="button"
            onClick={() => setFeeling('good')}
            className={`p-3 rounded-2xl border text-center transition ${
              feeling === 'good'
                ? 'bg-sky-500/15 border-sky-500 text-sky-300 font-bold'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Flame className="w-5 h-5 mx-auto mb-1 text-sky-400" />
            <div className="text-xs">Pas &amp; Optimal</div>
          </button>

          <button
            type="button"
            onClick={() => setFeeling('heavy')}
            className={`p-3 rounded-2xl border text-center transition ${
              feeling === 'heavy'
                ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-bold'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <AlertTriangle className="w-5 h-5 mx-auto mb-1 text-amber-400" />
            <div className="text-xs">Berat / Capek</div>
          </button>
        </div>

        {feeling === 'heavy' && (
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-amber-300">
              Apa kira-kira penyebab sesi ini terasa berat?
            </div>
            <div className="flex flex-wrap gap-2">
              {FATIGUE_LABELS.filter((f) => f.key !== 'fit_optimal').map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFatigueReason(item.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                    fatigueReason === item.key
                      ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Catatan singkat opsional (misal: bahu kanan enak, grip mantap)..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
        />

        <button
          type="button"
          onClick={handleSaveWorkout}
          className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5" /> Selesai &amp; Simpan Progres Latihan
        </button>
      </div>

      <ExercisePickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        dayPlan={sessionPlan}
        allPlans={allPlans}
        catalog={catalog}
        onAddExercise={handleAddMidSessionExercise}
        onSwapExercise={handleSwapMidSessionExercise}
        onCreateCustomExercise={onCreateCustomExercise}
      />
    </div>
  )
}
