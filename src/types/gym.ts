export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'biceps'
  | 'triceps'
  | 'calves'
  | 'core'

export type MovementPattern =
  | 'horizontal_chest_press'
  | 'incline_chest_press'
  | 'chest_fly'
  | 'overhead_press'
  | 'lateral_raise'
  | 'rear_delt'
  | 'vertical_pull'
  | 'horizontal_pull'
  | 'squat_compound'
  | 'knee_extension'
  | 'hip_hinge'
  | 'leg_curl'
  | 'biceps_curl'
  | 'hammer_curl'
  | 'triceps_overhead'
  | 'triceps_pushdown'
  | 'calf_raise'
  | 'core_flexion'

export interface SecondaryMuscleImpact {
  muscle: MuscleGroup
  /** Fractional set impact for hypertrophy recovery accounting (typically 0.5 for heavy compounds) */
  factor: number
}

export interface ExerciseDefinition {
  id: string
  name: string
  primaryMuscle: MuscleGroup
  secondaryMuscles: SecondaryMuscleImpact[]
  /** Specific anatomical region e.g. 'Mid-Chest (Sternal)', 'Upper Chest (Clavicular)' */
  subTarget: string
  movementPattern: MovementPattern
  equipment: 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable' | 'Bodyweight'
  defaultSets: number
  repMin: number
  repMax: number
  defaultWeightKg: number
  restSeconds: number
  /** Evidence-based Indonesian note shown in catalog & workout detail */
  scienceNote: string
  isCustom?: boolean
}

export type DayKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

export interface RoutineExercise {
  exerciseId: string
  targetSets: number
  repMin: number
  repMax: number
  restSeconds: number
}

export interface TreadmillTarget {
  enabled: boolean
  durationMin: number
  incline: number
  speedKmh: number
  goalNote: string
}

export type RestActivityType =
  | 'full_rest'
  | 'treadmill'
  | 'cycling'
  | 'running'
  | 'swimming'
  | 'sports'
  | 'stretching'

export interface RestActivityConfig {
  type: RestActivityType
  customLabel?: string
  durationMin: number
  note: string
}

export interface WorkoutDayPlan {
  dayKey: DayKey
  dayLabel: string
  shortDay: string
  splitName: string
  isRestDay: boolean
  restActivity?: RestActivityConfig
  focusSummary: string
  exercises: RoutineExercise[]
  treadmill: TreadmillTarget
}

export interface BodyProfile {
  heightCm: number
  targetWeightKg?: number
}

export interface WeightEntry {
  id: string
  dateISO: string
  weightKg: number
  /** Compressed base64 data URL of scale photo (optional) */
  photoDataUrl?: string
  note?: string
}

export interface LoggedSet {
  setNumber: number
  weightKg: number
  reps: number
  completed: boolean
}

export interface LoggedExercise {
  exerciseId: string
  sets: LoggedSet[]
}

export interface TreadmillLog {
  completed: boolean
  durationMin: number
  incline: number
  speedKmh: number
}

export type SessionFeeling = 'light' | 'good' | 'heavy'

export type FatigueReason =
  | 'fit_optimal'
  | 'tidur_kurang'
  | 'kerja_capek'
  | 'makan_kurang'
  | 'doms_belum_pulih'

export interface WorkoutSessionLog {
  id: string
  dateISO: string
  dayKey: DayKey
  splitName: string
  durationMinutes: number
  feeling: SessionFeeling
  fatigueReason: FatigueReason
  notes?: string
  exercises: LoggedExercise[]
  treadmill?: TreadmillLog
  prsAchieved: string[]
}

export interface SkippedDayRecord {
  dateISO: string
  dayKey: DayKey
  splitName: string
  reason: string
}
