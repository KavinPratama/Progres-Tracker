import { DAY_ORDER, MUSCLE_LABELS, PATTERN_LABELS } from '../data/exercises'
import type {
  DayKey,
  ExerciseDefinition,
  MuscleGroup,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/gym'

export type AlertSeverity = 'safe' | 'warning' | 'danger'

export interface CandidateEvaluation {
  severity: AlertSeverity
  alreadyExists: boolean
  overlappingExercises: ExerciseDefinition[]
  projectedSessionDirectSets: number
  projectedSessionEffectiveSets: number
  projectedWeeklyEffectiveSets: number
  reasons: string[]
  alternativeSuggestions: ExerciseDefinition[]
}

export interface SessionMuscleSummary {
  muscle: MuscleGroup
  label: string
  directSets: number
  effectiveSets: number
  status: 'optimal' | 'high' | 'junk_volume'
}

export interface SessionAuditResult {
  totalSets: number
  estimatedMinutes: number
  muscleSummaries: SessionMuscleSummary[]
  patternConflicts: {
    patternLabel: string
    exerciseNames: string[]
    muscleLabel: string
  }[]
  warnings: { severity: 'warning' | 'danger'; message: string }[]
}

export interface WeeklyMuscleAudit {
  muscle: MuscleGroup
  label: string
  directSets: number
  effectiveSets: number
  frequencyDays: number
  zone: 'under' | 'mev' | 'optimal' | 'high' | 'overtrain'
  zoneLabel: string
}

export interface RecoveryConflict {
  dayA: string
  dayB: string
  muscleLabel: string
  detail: string
}

export interface WeeklyAuditResult {
  overallStatus: AlertSeverity
  totalWeeklySets: number
  trainingDaysCount: number
  muscles: WeeklyMuscleAudit[]
  recoveryConflicts: RecoveryConflict[]
}

/** Epley 1RM Estimator: weight * (1 + reps / 30) */
export function estimate1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0
  if (reps === 1) return weightKg
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

export function getDayKeyFromDate(date: Date = new Date()): DayKey {
  const jsDay = date.getDay() // 0 = Sunday, 1 = Monday ...
  const map: DayKey[] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ]
  return map[jsDay]
}

/** Audit a single day's workout menu for junk volume (>8-10 sets/muscle) and redundant movement patterns */
export function auditDaySession(
  dayPlan: WorkoutDayPlan,
  catalog: ExerciseDefinition[]
): SessionAuditResult {
  const catalogMap = new Map(catalog.map((e) => [e.id, e]))
  const directMap = new Map<MuscleGroup, number>()
  const effectiveMap = new Map<MuscleGroup, number>()
  const patternBuckets = new Map<string, ExerciseDefinition[]>()

  let totalSets = 0

  for (const item of dayPlan.exercises) {
    const def = catalogMap.get(item.exerciseId)
    if (!def) continue
    totalSets += item.targetSets

    directMap.set(def.primaryMuscle, (directMap.get(def.primaryMuscle) ?? 0) + item.targetSets)
    effectiveMap.set(
      def.primaryMuscle,
      (effectiveMap.get(def.primaryMuscle) ?? 0) + item.targetSets
    )

    for (const sec of def.secondaryMuscles) {
      effectiveMap.set(
        sec.muscle,
        (effectiveMap.get(sec.muscle) ?? 0) + item.targetSets * sec.factor
      )
    }

    const bucket = patternBuckets.get(def.movementPattern) ?? []
    bucket.push(def)
    patternBuckets.set(def.movementPattern, bucket)
  }

  const muscleSummaries: SessionMuscleSummary[] = []
  const warnings: { severity: 'warning' | 'danger'; message: string }[] = []

  for (const [muscle, effSetsRaw] of effectiveMap.entries()) {
    const directSets = directMap.get(muscle) ?? 0
    const effectiveSets = Math.round(effSetsRaw * 10) / 10
    if (directSets === 0 && effectiveSets < 1.5) continue

    let status: SessionMuscleSummary['status'] = 'optimal'
    if (directSets > 10 || effectiveSets > 11) {
      status = 'junk_volume'
      warnings.push({
        severity: 'danger',
        message: `Over-Stimulus / Junk Volume pada ${MUSCLE_LABELS[muscle]}: ${directSets} set langsung (${effectiveSets} set efektif) dalam 1 sesi. Riset menganjurkan maks 6–10 set/otot per sesi agar pemulihan tidak terhambat.`,
      })
    } else if (directSets >= 9 || effectiveSets >= 9.5) {
      status = 'high'
      warnings.push({
        severity: 'warning',
        message: `Volume ${MUSCLE_LABELS[muscle]} cukup tinggi (${directSets} set langsung). Pastikan tidur & nutrisi cukup, atau kurangi 1–2 set jika terasa berat.`,
      })
    }

    muscleSummaries.push({
      muscle,
      label: MUSCLE_LABELS[muscle],
      directSets,
      effectiveSets,
      status,
    })
  }

  muscleSummaries.sort((a, b) => b.directSets - a.directSets || b.effectiveSets - a.effectiveSets)

  const patternConflicts: SessionAuditResult['patternConflicts'] = []
  for (const [pattern, defs] of patternBuckets.entries()) {
    if (defs.length > 1) {
      const names = defs.map((d) => d.name)
      const patternLabel = PATTERN_LABELS[pattern as keyof typeof PATTERN_LABELS] ?? pattern
      const muscleLabel = MUSCLE_LABELS[defs[0].primaryMuscle]
      patternConflicts.push({
        patternLabel,
        exerciseNames: names,
        muscleLabel,
      })
      warnings.push({
        severity: 'warning',
        message: `Redundansi Pola Gerakan (${patternLabel}): ${names.join(' + ')} melatih sudut ${muscleLabel} yang sama di satu sesi.`,
      })
    }
  }

  if (totalSets > 22) {
    warnings.push({
      severity: 'danger',
      message: `Total sesi mencapai ${totalSets} set (>22 set). Kelelahan sistem saraf (CNS) cenderung menurunkan kualitas gerakan di akhir latihan.`,
    })
  }

  const estimatedMinutes =
    Math.round(totalSets * 3.2) + (dayPlan.treadmill.enabled ? dayPlan.treadmill.durationMin : 0)

  return {
    totalSets,
    estimatedMinutes,
    muscleSummaries,
    patternConflicts,
    warnings,
  }
}

/**
 * Evaluate what happens BEFORE the user adds a candidate exercise to a day's workout!
 * Example: Day already has Barbell Bench Press, user tries to add Machine Chest Press -> Immediate Warning!
 */
export function evaluateCandidateExercise(
  dayPlan: WorkoutDayPlan,
  allPlans: WorkoutDayPlan[],
  candidate: ExerciseDefinition,
  candidateSets: number,
  catalog: ExerciseDefinition[]
): CandidateEvaluation {
  const catalogMap = new Map(catalog.map((e) => [e.id, e]))
  const alreadyExists = dayPlan.exercises.some((e) => e.exerciseId === candidate.id)

  const overlappingExercises: ExerciseDefinition[] = []
  let currentSessionDirect = 0
  let currentSessionEffective = 0

  for (const item of dayPlan.exercises) {
    const def = catalogMap.get(item.exerciseId)
    if (!def) continue
    if (def.movementPattern === candidate.movementPattern && def.id !== candidate.id) {
      overlappingExercises.push(def)
    }
    if (def.primaryMuscle === candidate.primaryMuscle) {
      currentSessionDirect += item.targetSets
      currentSessionEffective += item.targetSets
    }
    for (const sec of def.secondaryMuscles) {
      if (sec.muscle === candidate.primaryMuscle) {
        currentSessionEffective += item.targetSets * sec.factor
      }
    }
  }

  let currentWeeklyEffective = 0
  for (const plan of allPlans) {
    if (plan.isRestDay) continue
    for (const item of plan.exercises) {
      const def = catalogMap.get(item.exerciseId)
      if (!def) continue
      if (def.primaryMuscle === candidate.primaryMuscle) {
        currentWeeklyEffective += item.targetSets
      }
      for (const sec of def.secondaryMuscles) {
        if (sec.muscle === candidate.primaryMuscle) {
          currentWeeklyEffective += item.targetSets * sec.factor
        }
      }
    }
  }

  const projectedSessionDirectSets = currentSessionDirect + candidateSets
  const projectedSessionEffectiveSets =
    Math.round((currentSessionEffective + candidateSets) * 10) / 10
  const projectedWeeklyEffectiveSets =
    Math.round((currentWeeklyEffective + candidateSets) * 10) / 10

  const reasons: string[] = []
  let severity: AlertSeverity = 'safe'

  if (alreadyExists) {
    severity = 'warning'
    reasons.push(`${candidate.name} sudah ada di menu ${dayPlan.splitName}.`)
  }

  if (overlappingExercises.length > 0) {
    severity = projectedSessionDirectSets > 8 ? 'danger' : 'warning'
    const existingNames = overlappingExercises.map((e) => e.name).join(' & ')
    const patternLabel = PATTERN_LABELS[candidate.movementPattern]
    reasons.push(
      `Otot & sudut yang sama sudah dilatih! Sesi ini sudah punya ${existingNames} dengan pola "${patternLabel}" (${candidate.subTarget}). Menumpuk gerakan kembar berisiko memicu Over-Stimulus tanpa tambahan sinyal hipertrofi.`
    )
  }

  if (projectedSessionDirectSets > 10) {
    severity = 'danger'
    reasons.push(
      `Melewati batas Junk Volume per sesi! Total set langsung ${MUSCLE_LABELS[candidate.primaryMuscle]} akan menjadi ${projectedSessionDirectSets} set (batas efektif riset: 6–10 set per sesi).`
    )
  } else if (projectedSessionDirectSets > 8) {
    if (severity === 'safe') severity = 'warning'
    reasons.push(
      `Volume sesi mulai tinggi: ${MUSCLE_LABELS[candidate.primaryMuscle]} akan mencapai ${projectedSessionDirectSets} set langsung dalam 1 hari (sweet spot: 6–8 set).`
    )
  }

  if (projectedWeeklyEffectiveSets > 20) {
    severity = 'danger'
    reasons.push(
      `Risiko Overtraining Mingguan: Total volume ${MUSCLE_LABELS[candidate.primaryMuscle]} seminggu akan tembus ${projectedWeeklyEffectiveSets} set (melebihi batas pemulihan rata-rata 20 set/minggu).`
    )
  }

  // Suggest smart non-overlapping alternatives for the same primary muscle
  const usedPatternsInDay = new Set(
    dayPlan.exercises
      .map((e) => catalogMap.get(e.exerciseId)?.movementPattern)
      .filter(Boolean)
  )
  const alternativeSuggestions = catalog
    .filter(
      (ex) =>
        ex.primaryMuscle === candidate.primaryMuscle &&
        ex.id !== candidate.id &&
        !usedPatternsInDay.has(ex.movementPattern) &&
        !dayPlan.exercises.some((item) => item.exerciseId === ex.id)
    )
    .slice(0, 3)

  return {
    severity,
    alreadyExists,
    overlappingExercises,
    projectedSessionDirectSets,
    projectedSessionEffectiveSets,
    projectedWeeklyEffectiveSets,
    reasons,
    alternativeSuggestions,
  }
}

/** Audit the entire 7-day schedule for weekly muscle balance & <48h back-to-back muscle overlap */
export function auditWeeklySchedule(
  plans: WorkoutDayPlan[],
  catalog: ExerciseDefinition[]
): WeeklyAuditResult {
  const catalogMap = new Map(catalog.map((e) => [e.id, e]))
  const orderedPlans = DAY_ORDER.map(
    (dk) => plans.find((p) => p.dayKey === dk)!
  ).filter(Boolean)

  const allMuscles: MuscleGroup[] = [
    'chest',
    'back',
    'shoulders',
    'quads',
    'hamstrings',
    'glutes',
    'biceps',
    'triceps',
    'calves',
    'core',
  ]

  const directTotals = new Map<MuscleGroup, number>()
  const effectiveTotals = new Map<MuscleGroup, number>()
  const freqTotals = new Map<MuscleGroup, number>()
  const perDayDirect = new Map<DayKey, Map<MuscleGroup, number>>()

  let totalWeeklySets = 0
  let trainingDaysCount = 0

  for (const plan of orderedPlans) {
    const dayMuscleDirect = new Map<MuscleGroup, number>()
    if (!plan.isRestDay && plan.exercises.length > 0) {
      trainingDaysCount++
    }

    const hitToday = new Set<MuscleGroup>()
    for (const item of plan.exercises) {
      if (plan.isRestDay) continue
      const def = catalogMap.get(item.exerciseId)
      if (!def) continue

      totalWeeklySets += item.targetSets
      directTotals.set(
        def.primaryMuscle,
        (directTotals.get(def.primaryMuscle) ?? 0) + item.targetSets
      )
      effectiveTotals.set(
        def.primaryMuscle,
        (effectiveTotals.get(def.primaryMuscle) ?? 0) + item.targetSets
      )
      dayMuscleDirect.set(
        def.primaryMuscle,
        (dayMuscleDirect.get(def.primaryMuscle) ?? 0) + item.targetSets
      )
      hitToday.add(def.primaryMuscle)

      for (const sec of def.secondaryMuscles) {
        effectiveTotals.set(
          sec.muscle,
          (effectiveTotals.get(sec.muscle) ?? 0) + item.targetSets * sec.factor
        )
      }
    }

    for (const m of hitToday) {
      freqTotals.set(m, (freqTotals.get(m) ?? 0) + 1)
    }
    perDayDirect.set(plan.dayKey, dayMuscleDirect)
  }

  // Check consecutive days (including Sunday -> Monday wrap) for back-to-back direct training (<48h rest)
  const recoveryConflicts: RecoveryConflict[] = []
  for (let i = 0; i < orderedPlans.length; i++) {
    const today = orderedPlans[i]
    const tomorrow = orderedPlans[(i + 1) % orderedPlans.length]
    if (today.isRestDay || tomorrow.isRestDay) continue

    const todayMap = perDayDirect.get(today.dayKey)
    const tomorrowMap = perDayDirect.get(tomorrow.dayKey)
    if (!todayMap || !tomorrowMap) continue

    for (const m of allMuscles) {
      const setsA = todayMap.get(m) ?? 0
      const setsB = tomorrowMap.get(m) ?? 0
      // Flag if a major muscle gets >= 2 direct sets on back-to-back days
      if (setsA >= 2 && setsB >= 2) {
        recoveryConflicts.push({
          dayA: `${today.dayLabel} (${today.splitName})`,
          dayB: `${tomorrow.dayLabel} (${tomorrow.splitName})`,
          muscleLabel: MUSCLE_LABELS[m],
          detail: `${MUSCLE_LABELS[m]} dilatih langsung ${setsA} set di ${today.dayLabel} lalu langsung dihajar ${setsB} set di ${tomorrow.dayLabel} (<24 jam jeda, idealnya >= 48 jam).`,
        })
      }
    }
  }

  const muscles: WeeklyMuscleAudit[] = allMuscles.map((m) => {
    const directSets = directTotals.get(m) ?? 0
    const effectiveSets = Math.round((effectiveTotals.get(m) ?? 0) * 10) / 10
    const frequencyDays = freqTotals.get(m) ?? 0

    let zone: WeeklyMuscleAudit['zone'] = 'optimal'
    let zoneLabel = 'Optimal Hipertrofi (10–18 set)'

    // Small/accessory muscles like calves/core have slightly lower MEV
    const minMev = m === 'calves' || m === 'core' ? 2 : 5
    const minOptimal = m === 'calves' || m === 'core' ? 4 : 9

    if (effectiveSets > 20) {
      zone = 'overtrain'
      zoneLabel = 'Over-Volume (>20 set — rawan overtrain)'
    } else if (effectiveSets > 18) {
      zone = 'high'
      zoneLabel = 'Batas Atas Pemulihan (18–20 set)'
    } else if (effectiveSets >= minOptimal) {
      zone = 'optimal'
      zoneLabel = 'Optimal (Sweet Spot)'
    } else if (effectiveSets >= minMev) {
      zone = 'mev'
      zoneLabel = 'Cukup / Pemeliharaan (MEV)'
    } else {
      zone = 'under'
      zoneLabel = 'Kurang Stimulus (< MEV)'
    }

    return {
      muscle: m,
      label: MUSCLE_LABELS[m],
      directSets,
      effectiveSets,
      frequencyDays,
      zone,
      zoneLabel,
    }
  })

  let overallStatus: AlertSeverity = 'safe'
  if (
    recoveryConflicts.length > 0 ||
    muscles.some((m) => m.zone === 'overtrain')
  ) {
    overallStatus = 'danger'
  } else if (muscles.some((m) => m.zone === 'high')) {
    overallStatus = 'warning'
  }

  return {
    overallStatus,
    totalWeeklySets,
    trainingDaysCount,
    muscles,
    recoveryConflicts,
  }
}

/** Check actual logged workout history within the past 44 hours to warn about real-life under-recovered muscles */
export function checkLiveMuscleRecovery(
  dayPlan: WorkoutDayPlan,
  logs: WorkoutSessionLog[],
  catalog: ExerciseDefinition[],
  now: Date = new Date()
): { muscleLabel: string; hoursAgo: number; fromSplit: string }[] {
  if (dayPlan.isRestDay || logs.length === 0) return []
  const catalogMap = new Map(catalog.map((e) => [e.id, e]))

  const todaysPrimaryMuscles = new Set<MuscleGroup>()
  for (const item of dayPlan.exercises) {
    const def = catalogMap.get(item.exerciseId)
    if (def) todaysPrimaryMuscles.add(def.primaryMuscle)
  }

  const alerts: { muscleLabel: string; hoursAgo: number; fromSplit: string }[] = []
  const seenMuscles = new Set<MuscleGroup>()

  for (const log of logs) {
    const diffMs = now.getTime() - new Date(log.dateISO).getTime()
    const hoursAgo = Math.round(diffMs / (1000 * 60 * 60))
    if (hoursAgo >= 0 && hoursAgo < 44) {
      for (const loggedEx of log.exercises) {
        const completedCount = loggedEx.sets.filter((s) => s.completed).length
        if (completedCount < 2) continue
        const def = catalogMap.get(loggedEx.exerciseId)
        if (def && todaysPrimaryMuscles.has(def.primaryMuscle) && !seenMuscles.has(def.primaryMuscle)) {
          seenMuscles.add(def.primaryMuscle)
          alerts.push({
            muscleLabel: MUSCLE_LABELS[def.primaryMuscle],
            hoursAgo,
            fromSplit: log.splitName,
          })
        }
      }
    }
  }

  return alerts
}

/** Find the last logged performance for a specific exercise so we can auto-fill 1-tap sets & show targets! */
export function getLastExercisePerformance(
  exerciseId: string,
  logs: WorkoutSessionLog[]
): {
  lastDateISO: string
  sets: { weightKg: number; reps: number }[]
  best1RM: number
  allTimeBest1RM: number
  suggestionText: string
} | null {
  let latestMatch: { dateISO: string; sets: { weightKg: number; reps: number }[] } | null = null
  let allTimeBest1RM = 0

  // Ensure sorted newest first
  const sortedLogs = [...logs].sort(
    (a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime()
  )

  for (const log of sortedLogs) {
    const found = log.exercises.find((e) => e.exerciseId === exerciseId)
    if (!found) continue
    const completedSets = found.sets.filter((s) => s.completed && s.reps > 0)
    if (completedSets.length === 0) continue

    if (!latestMatch) {
      latestMatch = {
        dateISO: log.dateISO,
        sets: completedSets.map((s) => ({ weightKg: s.weightKg, reps: s.reps })),
      }
    }

    for (const s of completedSets) {
      const e1rm = estimate1RM(s.weightKg, s.reps)
      if (e1rm > allTimeBest1RM) allTimeBest1RM = e1rm
    }
  }

  if (!latestMatch) return null

  const best1RM = Math.max(
    ...latestMatch.sets.map((s) => estimate1RM(s.weightKg, s.reps))
  )
  const topSet = latestMatch.sets[0]
  const suggestionText =
    topSet.weightKg > 0
      ? `Target progres: coba ${topSet.weightKg}kg × ${topSet.reps + 1} rep, atau naikkan ke ${topSet.weightKg + 2.5}kg`
      : `Target progres: tambah +1 repetisi dari ${topSet.reps} rep sesi lalu`

  return {
    lastDateISO: latestMatch.dateISO,
    sets: latestMatch.sets,
    best1RM,
    allTimeBest1RM,
    suggestionText,
  }
}

/** Anti-Lupa Detector: detects splits that haven't been logged in >7 days so skipped days (like Push Day) aren't forgotten */
export function getOverdueSplits(
  plans: WorkoutDayPlan[],
  logs: WorkoutSessionLog[],
  now: Date = new Date()
): { dayKey: DayKey; splitName: string; daysSince: number | null }[] {
  if (logs.length === 0) return []
  const trainingPlans = plans.filter((p) => !p.isRestDay && p.exercises.length > 0)
  const overdue: { dayKey: DayKey; splitName: string; daysSince: number | null }[] = []

  for (const plan of trainingPlans) {
    const matchingLogs = logs
      .filter((l) => l.dayKey === plan.dayKey || l.splitName === plan.splitName)
      .sort((a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime())

    if (matchingLogs.length === 0) {
      overdue.push({ dayKey: plan.dayKey, splitName: plan.splitName, daysSince: null })
    } else {
      const diffDays = Math.floor(
        (now.getTime() - new Date(matchingLogs[0].dateISO).getTime()) / (1000 * 60 * 60 * 24)
      )
      if (diffDays >= 8) {
        overdue.push({ dayKey: plan.dayKey, splitName: plan.splitName, daysSince: diffDays })
      }
    }
  }

  return overdue
}

/** Smart progressive treadmill target based on recent sessions */
export function getSmartTreadmillTarget(
  plan: WorkoutDayPlan,
  logs: WorkoutSessionLog[]
): { durationMin: number; incline: number; speedKmh: number; progressionBadge?: string } {
  const base = plan.treadmill
  if (!base.enabled) {
    return { durationMin: 15, incline: 3, speedKmh: 5.0 }
  }

  const recentTreadmillLogs = [...logs]
    .sort((a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime())
    .filter((l) => l.treadmill?.completed)
    .slice(0, 2)

  if (
    recentTreadmillLogs.length === 2 &&
    recentTreadmillLogs.every((l) => l.feeling !== 'heavy')
  ) {
    return {
      durationMin: base.durationMin + 2,
      incline: Math.round((base.incline + 0.5) * 10) / 10,
      speedKmh: base.speedKmh,
      progressionBadge: '+2 mnt & +0.5% Incline (Konsisten 2 sesi!)',
    }
  }

  return {
    durationMin: base.durationMin,
    incline: base.incline,
    speedKmh: base.speedKmh,
  }
}
