import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { requestAiCoach } from './aiCoach'
import { SplitOnboarding, type SplitTemplateId } from './components/SplitOnboarding'
import { isSupabaseConfigured, signInWithGoogle, signOutAccount, supabase } from './lib/supabase'
import {
  fetchLatestWeightEntry,
  fetchUserProfile,
  fetchWorkoutPlans,
  fetchWorkoutSessions,
  saveAllWorkoutPlans,
  saveSingleWorkoutPlan,
  saveWeightEntryToCloud,
  upsertUserProfile,
  upsertWorkoutSession,
  type SyncedDayPlan,
} from './lib/syncService'
import { decodeBackup, encodeBackup, estimate1RM, fatigueReasons, feelings, maxBackupBytes, mergeSessions, type Fatigue, type Feeling, type Log, type Reflection, type Set, type Treadmill, type Work } from './sessionBackup'

const paths = {
  pulse: 'M2 12h5l3-8 4 16 3-8h5', download: 'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  lift: 'm6.5 6.5 11 11M4 9l5-5m6 16 5-5M2 7l5-5m10 20 5-5',
  calendar: 'M8 3v4m8-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  progress: 'M3 3v18h18M7 15l5-5 4 3 5-6m-4 0h4v4', clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6', chevron: 'm9 6 6 6-6 6', check: 'm5 12 4 4L19 6',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v6m-4 0h8',
  close: 'm6 6 12 12M18 6 6 18', plus: 'M12 5v14M5 12h14', info: 'M12 11v5m0-8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  play: 'm8 5 12 7-12 7V5Z',
  scale: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2.5 6a7.5 7.5 0 0 1 9 0M12 13l2-3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  list: 'M9 5h12M9 12h12M9 19h12M3 5h.01M3 12h.01M3 19h.01',
  treadmill: 'M3 19h17a1 1 0 0 0 1-1v-2H3a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1Zm13-3 2-11h3M6 19v2m12-2v2',
  warning: 'M10.4 4.3 2.6 18a1.3 1.3 0 0 0 1.1 2h16.6a1.3 1.3 0 0 0 1.1-2L13.6 4.3a1.8 1.8 0 0 0-3.2 0ZM12 9v4m0 3h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01', back: 'M20 12H4m6 6-6-6 6-6',
  search: 'm16 16 4 4m-2-9a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  swap: 'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4',
  edit: 'm14 5 5 5M4 20l5-1L21 7l-4-4L5 15l-1 5Z',
  up: 'M12 19V5m-5 5 5-5 5 5', down: 'M12 5v14m-5-5 5 5 5-5',
  moon: 'M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z',
  cycle: 'M8 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm16 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 17l6-10 4 10h-10m10 0 4-12h2M8 7h4',
  run: 'M16 4h.01M4 20l5-4 2-5m7 9-4-5-2-4 2-4 3 4h4M4 11l4-3h5',
  swim: 'M2 19c2 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2M5 15l5-4 4 2m4-3a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM10 11l4-5-3-2',
  ball: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM5 5l14 14M5 19 19 5M3 11c6 1 9 4 10 10m-2-18c1 6 4 9 10 10',
  stretch: 'M12 4h.01M3 7l9 3 9-3m-9 3v5m0 0-5 6m5-6 5 6',
  upload: 'M12 15V3m-4 4 4-4 4 4M4 16v4h16v-4',
  database: 'M21 6c0 1.7-4 3-9 3S3 7.7 3 6s4-3 9-3 9 1.3 9 3ZM3 6v12c0 1.7 4 3 9 3s9-1.3 9-3V6M3 12c0 1.7 4 3 9 3s9-1.3 9-3',
  flask: 'M9 3h6m-5 0v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10',
}
type IconName = keyof typeof paths
function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={paths[name]} /></svg>
}

type Exercise = { name: string; muscle: string; target: string; pattern: string; kg: number; reps: number; rest: number; sets?: number; note: string }
const pushDay: Exercise[] = [
  { name: 'Barbell Bench Press', muscle: 'Dada', target: 'Dada tengah (Sternal)', pattern: 'Dorong horizontal', kg: 50, reps: 8, rest: 150, sets: 3, note: 'Jaga kaki menapak dan gunakan rentang gerak yang nyaman bagi bahu. Tambah beban setelah mencapai target repetisi dengan teknik yang konsisten.' },
  { name: 'Incline Dumbbell Press', muscle: 'Dada', target: 'Dada atas (Clavicular)', pattern: 'Dorong miring', kg: 20, reps: 10, rest: 120, sets: 3, note: 'Atur bangku 30 derajat untuk mengaktifkan dada atas tanpa membebani bahu depan secara berlebihan.' },
  { name: 'Dumbbell Lateral Raise', muscle: 'Bahu', target: 'Deltoid lateral', pattern: 'Abduksi bahu', kg: 8, reps: 12, rest: 75, sets: 3, note: 'Gunakan beban yang terkontrol dan arahkan siku sedikit ke depan tanpa mengayun badan.' },
  { name: 'Overhead Cable Triceps Extension', muscle: 'Lengan', target: 'Trisep (Long Head)', pattern: 'Ekstensi overhead', kg: 17.5, reps: 12, rest: 75, sets: 3, note: 'Posisi lengan di atas kepala memberi regangan maksimal pada long head trisep untuk hipertrofi optimal.' },
]
const pullDay: Exercise[] = [
  { name: 'Wide-Grip Lat Pulldown', muscle: 'Punggung', target: 'Latissimus dorsi', pattern: 'Tarik vertikal', kg: 45, reps: 10, rest: 120, sets: 3, note: 'Arahkan siku ke bawah menuju pinggul dan kembalikan beban dengan terkendali.' },
  { name: 'Seated Cable Row', muscle: 'Punggung', target: 'Punggung tengah & romboid', pattern: 'Tarik horizontal', kg: 45, reps: 10, rest: 120, sets: 3, note: 'Tarik siku ke belakang tanpa mengayun. Biarkan tulang belikat bergerak secara alami.' },
  { name: 'Rope Face Pull', muscle: 'Bahu', target: 'Deltoid posterior', pattern: 'Tarik bahu belakang', kg: 17.5, reps: 15, rest: 75, sets: 3, note: 'Tarik tali ke arah dahi dengan rotasi eksternal bahu untuk menjaga postur dan kesehatan bahu.' },
  { name: 'Incline Dumbbell Curl', muscle: 'Lengan', target: 'Bisep (Long Head)', pattern: 'Fleksi siku', kg: 10, reps: 12, rest: 75, sets: 3, note: 'Posisi bahu di belakang badan memberi regangan penuh pada bisep tanpa momentum.' },
]
const lowerDay: Exercise[] = [
  { name: 'Hack Squat', muscle: 'Kaki', target: 'Kuadrisep & glute', pattern: 'Dominan lutut', kg: 60, reps: 8, rest: 150, sets: 3, note: 'Turun sejauh yang bisa dikendalikan dengan kaki stabil untuk stimulus kuadrisep maksimal.' },
  { name: 'Barbell Romanian Deadlift', muscle: 'Kaki', target: 'Hamstring & glute', pattern: 'Hip hinge', kg: 60, reps: 10, rest: 150, sets: 3, note: 'Dorong pinggul ke belakang dengan lutut sedikit menekuk. Hentikan penurunan saat regangan hamstring maksimal.' },
  { name: 'Leg Extension', muscle: 'Kaki', target: 'Kuadrisep (Rectus Femoris)', pattern: 'Ekstensi lutut', kg: 40, reps: 12, rest: 90, sets: 3, note: 'Gerakan isolasi kuadrisep yang efektif melatih rectus femoris tanpa kelelahan sistemik berlebih.' },
  { name: 'Seated Leg Curl', muscle: 'Kaki', target: 'Hamstring', pattern: 'Fleksi lutut', kg: 35, reps: 12, rest: 90, sets: 3, note: 'Posisi duduk membuat hamstring lebih teregang dibanding posisi tengkurap.' },
  { name: 'Standing Calf Raise', muscle: 'Kaki', target: 'Betis (Gastrocnemius)', pattern: 'Plantar fleksi', kg: 45, reps: 15, rest: 75, sets: 3, note: 'Beri jeda 1–2 detik di posisi terbawah agar regangan betis optimal dan tidak memantul.' },
]
const upperDay: Exercise[] = [
  { name: 'Machine Chest Press', muscle: 'Dada', target: 'Dada tengah (Sternal)', pattern: 'Dorong horizontal', kg: 45, reps: 10, rest: 120, sets: 3, note: 'Stabilitas mesin memudahkan fokus mendorong mendekati failure dengan aman.' },
  { name: 'Chest-Supported Row', muscle: 'Punggung', target: 'Punggung atas & tengah', pattern: 'Tarik horizontal', kg: 40, reps: 10, rest: 120, sets: 3, note: 'Sandaran dada menghilangkan beban punggung bawah sehingga pemulihan lebih cepat.' },
  { name: 'Seated Dumbbell Shoulder Press', muscle: 'Bahu', target: 'Deltoid anterior', pattern: 'Dorong vertikal', kg: 18, reps: 10, rest: 120, sets: 2, note: 'Gunakan rentang gerak nyaman dan jaga rusuk serta panggul tetap stabil.' },
  { name: 'Neutral-Grip Pulldown', muscle: 'Punggung', target: 'Latissimus dorsi', pattern: 'Tarik vertikal', kg: 45, reps: 10, rest: 120, sets: 2, note: 'Pegangan netral lebih ramah untuk pergelangan tangan dan sendi bahu.' },
  { name: 'Cable Lateral Raise', muscle: 'Bahu', target: 'Deltoid lateral', pattern: 'Abduksi bahu', kg: 5, reps: 15, rest: 75, sets: 3, note: 'Kabel menjaga ketegangan konstan dari posisi bawah hingga puncak gerakan.' },
  { name: 'Dumbbell Hammer Curl', muscle: 'Lengan', target: 'Brachialis & lengan bawah', pattern: 'Fleksi netral', kg: 12, reps: 12, rest: 75, sets: 2, note: 'Menargetkan brachialis dan brachioradialis untuk ketebalan lengan.' },
  { name: 'Cable Rope Triceps Pushdown', muscle: 'Lengan', target: 'Trisep (Lateral & Medial)', pattern: 'Ekstensi siku', kg: 20, reps: 12, rest: 75, sets: 2, note: 'Pertahankan siku diam di samping badan dan kendalikan fase turunnya.' },
]
const fullbodyDay: Exercise[] = [
  { name: 'Leg Press', muscle: 'Kaki', target: 'Kuadrisep & glute', pattern: 'Dominan lutut', kg: 100, reps: 10, rest: 120, sets: 3, note: 'Pertahankan panggul menempel pada sandaran untuk stimulus kaki dengan kelelahan rendah.' },
  { name: 'Dumbbell Romanian Deadlift', muscle: 'Kaki', target: 'Hamstring & glute', pattern: 'Hip hinge', kg: 22.5, reps: 12, rest: 120, sets: 3, note: 'Jaga dumbbell tetap dekat paha saat mendorong pinggul ke belakang.' },
  { name: 'Pec Deck Fly', muscle: 'Dada', target: 'Dada tengah (Isolasi)', pattern: 'Adduksi dada', kg: 35, reps: 12, rest: 90, sets: 3, note: 'Isolasi dada tanpa kelelahan trisep, ideal untuk penutup volume mingguan.' },
  { name: 'Single-Arm Dumbbell Row', muscle: 'Punggung', target: 'Latissimus unilateral', pattern: 'Tarik horizontal', kg: 20, reps: 12, rest: 90, sets: 3, note: 'Latihan satu sisi membantu menyeimbangkan kekuatan kiri dan kanan.' },
  { name: 'Dumbbell Lateral Raise', muscle: 'Bahu', target: 'Deltoid lateral', pattern: 'Abduksi bahu', kg: 8, reps: 15, rest: 75, sets: 2, note: 'Tambahan volume ringan untuk bahu samping di akhir minggu.' },
  { name: 'Hanging Knee Raise', muscle: 'Lengan', target: 'Perut (Rectus Abdominis)', pattern: 'Fleksi tulang belakang', kg: 0, reps: 15, rest: 60, sets: 2, note: 'Gulung panggul ke atas saat mengangkat lutut agar otot perut bekerja penuh.' },
]
const catalogMap = new Map<string, Exercise>()
for (const ex of [...pushDay, ...pullDay, ...lowerDay, ...upperDay, ...fullbodyDay,
  { name: 'Dumbbell Bench Press', muscle: 'Dada', target: 'Dada tengah', pattern: 'Dorong horizontal', kg: 20, reps: 10, rest: 120, note: 'Cari lintasan yang nyaman untuk bahu dan kendalikan dumbbell saat turun.' },
  { name: 'Barbell Squat', muscle: 'Kaki', target: 'Kuadrisep & glute', pattern: 'Dominan lutut', kg: 60, reps: 8, rest: 150, note: 'Turun sejauh yang bisa dikendalikan dengan kaki stabil.' },
  { name: 'Dumbbell Curl', muscle: 'Lengan', target: 'Bisep brakii', pattern: 'Fleksi siku', kg: 10, reps: 12, rest: 90, note: 'Tekuk siku tanpa mendorong bahu ke depan.' },
  { name: 'Hip Adduction Machine', muscle: 'Kaki', target: 'Paha dalam (Adductors)', pattern: 'Adduksi pinggul', kg: 35, reps: 12, rest: 75, note: 'Rapatkan paha secara terkendali, tahan 1 detik saat posisi rapat dan rasakan regangan paha dalam saat membuka.' },
  { name: 'Hip Abduction Machine', muscle: 'Kaki', target: 'Bokong samping (Gluteus Medius)', pattern: 'Abduksi pinggul', kg: 35, reps: 12, rest: 75, note: 'Dorong lutut ke luar tanpa mengayun punggung bawah untuk kestabilan pinggul & bentuk glute samping.' },
]) {
  if (!catalogMap.has(ex.name)) catalogMap.set(ex.name, ex)
}
const customExercisesKey = 'gympulse-custom-exercises-v1'
function loadCustomExercises(): Exercise[] {
  try {
    const raw = localStorage.getItem(customExercisesKey)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch { return [] }
}
const customCatalog: Exercise[] = loadCustomExercises()
for (const ex of customCatalog) {
  if (!catalogMap.has(ex.name)) catalogMap.set(ex.name, ex)
}
const catalog: Exercise[] = Array.from(catalogMap.values())
function registerCustomExercise(ex: Exercise) {
  if (!catalog.some(c => c.name.toLowerCase() === ex.name.toLowerCase())) {
    catalog.push(ex)
    customCatalog.push(ex)
    try { localStorage.setItem(customExercisesKey, JSON.stringify(customCatalog)) } catch { /* ignore */ }
  }
}
const exerciseInfo = (name: string) => catalog.find(exercise => exercise.name === name)
const plans = [
  { name: 'Push Day', split: 'Push Day', emphasis: 'Dada, Bahu Samping & Trisep', focus: 'Dada tengah & atas, bahu samping, triceps long head', day: 'Senin', minutes: 55, exercises: pushDay },
  { name: 'Pull Day', split: 'Pull Day', emphasis: 'Punggung, Bahu Belakang & Bisep', focus: 'Lebar & tebal punggung, bahu belakang, biceps', day: 'Selasa', minutes: 55, exercises: pullDay },
  { name: 'Lower Day', split: 'Lower Day', emphasis: 'Quads, Hamstring, Glute & Betis', focus: 'Kuadrisep, hamstring, glutes & betis (jeda 72 jam sebelum Sabtu)', day: 'Rabu', minutes: 55, exercises: lowerDay },
  { name: 'Upper Day', split: 'Upper Day', emphasis: 'Stimulus Upper ke-2 Terukur', focus: '72j pasca Push, 48j pasca Pull, 48j sebelum Fullbody Sabtu', day: 'Kamis', minutes: 60, exercises: upperDay },
  { name: 'Fullbody Day', split: 'Fullbody Day', emphasis: 'Penutup Minggu Efisien', focus: 'Kaki, isolasi dada, row unilateral, bahu & core', day: 'Sabtu', minutes: 60, exercises: fullbodyDay },
]
type Draft = { plan: number; start: number; work: Work[]; title?: string; estimate?: number; treadmill?: Treadmill; target?: Treadmill; restUntil?: number; restSource?: string }
const skipReasons = ['Waktu tidak cukup', 'Butuh pemulihan', 'Jadwal berubah', 'Alasan lain'] as const
type SkipReason = (typeof skipReasons)[number]
type Skips = Record<string, { plan: number; reason: SkipReason }>
type BodyCheckIn = { kg: number; height: number; target: number; date: string | null; photo?: string }
type ScheduleOverrides = Record<string, number>
const defaultBody: BodyCheckIn = { kg: 74.8, height: 178, target: 72, date: null }
const bodyKey = 'gympulse-body-v1'
const weekdayPlan = [null, 0, 1, 2, 3, null, 4]
const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const fullWeekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const activities = [
  { id: 'rest', name: 'Istirahat Total', icon: 'moon', minutes: 0 },
  { id: 'treadmill', name: 'Treadmill', icon: 'treadmill', minutes: 25 },
  { id: 'cycling', name: 'Bersepeda', icon: 'cycle', minutes: 30 },
  { id: 'running', name: 'Lari', icon: 'run', minutes: 20 },
  { id: 'swimming', name: 'Renang', icon: 'swim', minutes: 25 },
  { id: 'sports', name: 'Olahraga', icon: 'ball', minutes: 30 },
  { id: 'stretching', name: 'Peregangan', icon: 'stretch', minutes: 15 },
] as const satisfies readonly { id: string; name: string; icon: IconName; minutes: number }[]
type ActivityId = typeof activities[number]['id']
type PlannedLift = { name: string; sets: number; reps: number; rest: number }
type DayPlan = { mode: 'train' | 'rest'; base: number; title: string; lifts: PlannedLift[]; treadmill: Treadmill | null; recovery: { activity: ActivityId; minutes: number; note: string } }
type PlanRevisions = Partial<Record<number, { since: number; program: DayPlan }[]>>
const dayIndex = (date: Date) => (date.getDay() + 6) % 7
const dateStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
const activityInfo = (id: ActivityId) => activities.find(a => a.id === id) ?? activities[0]
const recoveryText = (program: DayPlan) => `${activityInfo(program.recovery.activity).name}${program.recovery.minutes ? ` · ${program.recovery.minutes} menit` : ''}`
const day = (ago = 0) => { const d = new Date(); d.setDate(d.getDate() - ago); return d }
const dateKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const fmt = (n: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(n)
const decimal = (n: number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)
const dayLabel = (d: Date, long = false) => d.toLocaleDateString('id-ID', { weekday: long ? 'long' : 'short', ...(long ? { day: 'numeric', month: 'long' } : {}) })
const dateShort = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
function defaultProgram(index: number, override?: number): DayPlan {
  const selected = override ?? weekdayPlan[(index + 1) % 7]
  const base = selected ?? 0
  const isSunday = index === 6
  return {
    mode: selected === null ? 'rest' : 'train', base, title: splitTitle(base),
    lifts: plans[base].exercises.map(e => ({ name: e.name, sets: e.sets ?? 3, reps: e.reps, rest: e.rest })),
    treadmill: null,
    recovery: isSunday
      ? { activity: 'rest', minutes: 0, note: 'Istirahat penuh, tidur cukup, plus waktunya timbang berat badan & foto timbangan mingguan.' }
      : { activity: 'treadmill', minutes: 25, note: 'Jalan santai Zone 2 (opsional) bantu aliran darah & recovery sebelum Fullbody Sabtu.' },
  }
}
function programForDate(date: Date, revisions: PlanRevisions, overrides: ScheduleOverrides, dayOverrides?: Record<string, DayPlan>) {
  const key = dateKey(date)
  if (dayOverrides?.[key]) return dayOverrides[key]
  const index = dayIndex(date)
  return revisions[index]?.find(revision => revision.since <= dateStart(date))?.program ?? defaultProgram(index, overrides[key])
}
function estimateWorkout(program: DayPlan, target: Treadmill) {
  const minutes = 8 + target.minutes + program.lifts.reduce((sum, e) => sum + 1 + (e.sets * e.reps * 3 + (e.sets - 1) * e.rest) / 60, 0)
  return Math.ceil(minutes / 5) * 5
}
const weekDates = (today: Date) => {
  const offset = (today.getDay() + 6) % 7
  return weekdays.map((_, i) => { const date = new Date(today); date.setDate(date.getDate() - offset + i); return date })
}
const workFor = (plan: number, done = false, scale = 1): Work[] => plans[plan].exercises.map(e => ({
  name: e.name, muscle: e.muscle, sets: Array.from({ length: 3 }, () => ({ kg: Math.round(e.kg * scale * 2) / 2, reps: e.reps, done })),
}))
function prefill(exercise: Exercise, logs: Log[], prescription?: PlannedLift): Work {
  const matching = logs.filter(log => log.work.some(w => w.name === exercise.name && w.sets.some(s => s.done)))
  const last = matching.find(log => !log.id.startsWith('contoh-')) ?? matching[0]
  const sets = last?.work.find(w => w.name === exercise.name && w.sets.some(s => s.done))?.sets.filter(s => s.done) ?? []
  return { name: exercise.name, muscle: exercise.muscle, rest: prescription?.rest ?? exercise.rest, targetReps: prescription?.reps ?? exercise.reps, sets: Array.from({ length: prescription?.sets ?? 3 }, (_, i) => {
    const previous = sets[i] ?? sets[sets.length - 1]
    return previous ? { kg: previous.kg, reps: previous.reps, prior: true, done: false } : { kg: exercise.kg, reps: prescription?.reps ?? exercise.reps, done: false }
  }) }
}
function suggestedTreadmill(plan: number, logs: Log[]): Treadmill {
  const reflection = logs.find(log => log.reflection && !isDemo(log))?.reflection
  if (reflection?.feeling === 'Berat' || reflection?.fatigue.includes('DOMS')) return { minutes: 8, incline: 0, speed: 3.5 }
  if (plan === 2) return { minutes: 10, incline: 2, speed: 4.5 }
  if (plan === 3) return { minutes: 15, incline: 5, speed: 5.3 }
  if (plan === 4) return { minutes: 15, incline: 5, speed: 5.5 }
  return { minutes: 15, incline: 4, speed: 5.2 }
}
const timerText = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const splitTitle = (plan: number) => `${plans[plan].split} — ${plans[plan].emphasis}`
const volume = (work: Work[]) => work.reduce((sum, e) => sum + e.sets.reduce((v, s) => v + (s.done ? s.kg * s.reps : 0), 0), 0)
const logsKey = 'gympulse-logs-v1'
const isDemo = (log: Log) => log.id.startsWith('contoh-')
const demoRows: [number, number, number, number, number, Feeling, Fatigue][] = [
  [2, 1, 48, 1, 15, 'Pas', 'Fit'], [3, 3, 52, 1, 10, 'Berat', 'DOMS'], [1, 5, 46, .94, 0, 'Pas', 'Kurang Tidur'],
  [0, 7, 54, .94, 15, 'Pas', 'Fit'], [2, 10, 47, .88, 12, 'Ringan', 'Fit'], [3, 13, 45, .91, 8, 'Berat', 'Capek Kerja'],
  [0, 16, 50, .87, 15, 'Pas', 'Fit'], [1, 20, 49, .87, 10, 'Pas', 'Fit'], [2, 24, 45, .85, 15, 'Ringan', 'Fit'],
]
const seed = (): Log[] => demoRows.map(([plan, ago, minutes, scale, cardio, feeling, fatigue]) => ({
  id: `contoh-${ago}`, plan, date: day(ago).toISOString(), minutes, work: workFor(plan, true, scale),
  reflection: { feeling, fatigue: [fatigue] },
  treadmill: cardio ? { ...suggestedTreadmill(plan, []), minutes: cardio } : undefined,
}))
function loadSessionHistory() {
  const saved = load<Log[]>(logsKey, () => [])
  try {
    if (!localStorage.getItem('gympulse-clean-v1')) {
      localStorage.setItem('gympulse-clean-v1', '1')
      return saved.filter(log => !isDemo(log))
    }
  } catch { /* local storage unavailable */ }
  return saved
}
const panel = 'rounded-xl border border-line bg-panel'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-ink hover:bg-[#34D399]'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold hover:bg-raised'
const ghost = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-raised hover:text-bright'
const field = 'min-h-11 min-w-0 w-full rounded-lg border border-line bg-ink px-2.5 text-sm font-semibold text-bright [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
const label = 'text-sm text-muted'
const tabs: { name: string; icon: IconName }[] = [{ name: 'Dashboard', icon: 'dashboard' }, { name: 'Latihan', icon: 'lift' }, { name: 'Jadwal', icon: 'calendar' }, { name: 'Progres', icon: 'progress' }]

function load<T,>(key: string, fallback: () => T): T {
  try { const value = localStorage.getItem(key); if (value !== null) return JSON.parse(value) as T } catch { /* local storage unavailable */ }
  return fallback()
}
function Segments({ range, onChange }: { range: number; onChange: (range: number) => void }) {
  return <div role="group" aria-label="Rentang volume" className="flex shrink-0 gap-0.5 rounded-lg border border-line bg-ink p-0.5">
    {[7, 30].map(n => <button key={n} type="button" aria-pressed={range === n} onClick={() => onChange(n)} className={`min-h-11 rounded-md px-2.5 text-sm font-semibold sm:px-3 ${range === n ? 'bg-raised text-bright' : 'text-muted hover:text-bright'}`}>{n} Hari</button>)}
  </div>
}
function Chart({ logs }: { logs: Log[] }) {
  const [range, setRange] = useState(7)
  const size = range === 7 ? 1 : 5
  const values = Array.from({ length: range / size }, (_, i) => {
    const ago = range - (i + 1) * size
    const first = day(ago + size - 1)
    const last = day(ago)
    const keys = Array.from({ length: size }, (_, j) => dateKey(day(ago + j)))
    return { key: dateKey(first), label: size === 1 ? dayLabel(first).slice(0, 3) : String(first.getDate()), title: size === 1 ? dateShort(first) : `${dateShort(first)}–${dateShort(last)}`, value: logs.filter(l => keys.includes(dateKey(new Date(l.date)))).reduce((s, l) => s + volume(l.work), 0) }
  })
  const peak = Math.max(...values.map(v => v.value))
  const step = Math.max(2000, Math.ceil(peak / 3000) * 1000)
  const max = 3 * step
  const [selected, setSelected] = useState<string | null>(null)
  const ready = values.find(v => v.key === selected)
  return <section className={`${panel} min-w-0 p-[18px] sm:p-5`} aria-label="Grafik volume latihan">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-[17px] font-bold tracking-[-0.025em]">Volume Latihan</h2><p className={`${label} mt-1`}>{ready ? `${ready.title} · ${fmt(ready.value)} kg` : 'Total beban yang diangkat'}</p></div>
      <Segments range={range} onChange={r => { setRange(r); setSelected(null) }} />
    </div>
    <div className="mt-5 flex gap-2 sm:gap-3">
      <div aria-hidden="true" className="flex h-[127px] w-8 shrink-0 flex-col justify-between text-right text-xs leading-none text-muted">{[3, 2, 1, 0].map(n => <span key={n}>{n ? `${fmt(n * step / 1000)} rb` : '0'}</span>)}</div>
      <div className="relative min-w-0 flex-1">
        <div className="pointer-events-none absolute inset-x-0 top-[5px] flex h-[116px] flex-col justify-between" aria-hidden="true">{[0, 1, 2, 3].map(n => <div key={n} className={`border-t ${n === 3 ? 'border-line' : 'border-dashed border-line'}`} />)}</div>
        <div className="relative grid" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
          {values.map(v => <button key={v.key} type="button" onClick={() => setSelected(selected === v.key ? null : v.key)} aria-pressed={selected === v.key} aria-label={`${v.title}: ${fmt(v.value)} kg`} title={`${v.title}: ${fmt(v.value)} kg`} className="group flex min-w-0 flex-col items-center text-xs text-muted hover:text-bright">
            <span className="flex h-[121px] w-full items-end justify-center"><span className={`w-[55%] max-w-11 rounded-t-[4px] group-hover:bg-accent ${selected === v.key || (peak > 0 && v.value === peak && !ready) ? 'bg-accent' : v.value ? 'bg-[#08674c]' : 'bg-line'}`} style={{ height: `${v.value ? Math.max(4, v.value / max * 116) : 3}px` }} /></span>
            <span className="pt-2.5">{v.label}</span>
          </button>)}
        </div>
      </div>
    </div>
    <div className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-sm text-muted"><span className="h-2 w-2 rounded-[2px] bg-accent" /> Volume (kg)</div>
  </section>
}
function Activity({ logs, onSelect, onAll }: { logs: Log[]; onSelect: (log: Log) => void; onAll?: () => void }) {
  return <section className={`${panel} min-w-0 p-[18px] sm:p-5`}>
    <div className="flex items-center justify-between gap-2">
      <div><h2 className="text-[17px] font-bold tracking-[-0.025em]">Aktivitas Terakhir</h2><p className={`${label} mt-1`}>{logs.some(l => l.id.startsWith('contoh-')) ? 'Termasuk data contoh' : 'Riwayat sesi latihanmu'}</p></div>
      {onAll && <button type="button" onClick={onAll} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-accent hover:underline">Lihat semua <Icon name="chevron" size={15} /></button>}
    </div>
    <div className="mt-3 divide-y divide-line">
      {(onAll ? logs.slice(0, 3) : logs).map(log => {
        const d = new Date(log.date)
        const date = dateKey(d) === dateKey(day()) ? 'Hari ini' : dateKey(d) === dateKey(day(1)) ? 'Kemarin' : dateShort(d)
        return <button type="button" key={log.id} onClick={() => onSelect(log)} className="flex min-h-[62px] w-full items-center gap-3 rounded-sm text-left hover:bg-raised/60">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-raised text-muted"><Icon name="lift" size={17} /></span>
          <span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{log.title ?? plans[log.plan].name}</span><span className="mt-0.5 block text-sm text-muted">{date} · {fmt(log.minutes)} menit</span></span>
          <span className="shrink-0 text-right text-sm font-semibold">{fmt(volume(log.work))} <span className="font-normal text-muted">kg</span></span>
          <Icon name="chevron" size={15} className="shrink-0 text-muted" />
        </button>
      })}
      {!logs.length && <p className="py-4 text-sm text-muted">Belum ada sesi tercatat.</p>}
    </div>
  </section>
}

const bmiRanges = [
  { name: 'Kurus', min: 12, max: 18.5, text: 'text-[#F59E0B]', fill: 'bg-[#F59E0B]' },
  { name: 'Ideal', min: 18.5, max: 25, text: 'text-accent', fill: 'bg-accent' },
  { name: 'Berlebih', min: 25, max: 30, text: 'text-[#F59E0B]', fill: 'bg-[#F59E0B]' },
  { name: 'Obesitas', min: 30, max: 40, text: 'text-[#F43F5E]', fill: 'bg-[#F43F5E]' },
]
function BodyCard({ body, onRecord }: { body: BodyCheckIn; onRecord: () => void }) {
  const bmi = body.kg / (body.height / 100) ** 2
  const rangeIndex = bmi < 18.5 ? 0 : bmi < 25 ? 1 : bmi < 30 ? 2 : 3
  const active = bmiRanges[rangeIndex]
  const position = Math.max(1, Math.min(99, (rangeIndex + (bmi - active.min) / (active.max - active.min)) * 25))
  const delta = Math.round((body.target - body.kg) * 10) / 10
  return <section aria-labelledby="body-title" className={`${panel} min-w-0 p-[18px] sm:p-5`}>
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div className="flex items-center gap-2"><Icon name="scale" className="text-accent" /><h2 id="body-title" className="text-[17px] font-bold tracking-[-0.025em]">Berat &amp; BMI</h2></div>
      <button type="button" onClick={onRecord} className={`${secondary} border-[#235442] text-accent`}><Icon name="plus" size={16} /> Catat Berat</button>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-4">
      <div>
        <p className={label}>Berat saat ini</p>
        <p className="mt-0.5 text-[29px] leading-tight font-extrabold tracking-[-0.05em] sm:text-[34px]">{decimal(body.kg)} <span className="text-sm font-medium tracking-normal text-muted">kg</span></p>
        <p className={`${label} mt-0.5`}>{body.date ? `Dicatat ${dateShort(new Date(body.date))}` : 'Data contoh'}</p>
      </div>
      <div className="rounded-lg border border-line bg-ink px-2.5 py-2 sm:px-3">
        <p className={label}>Selisih ke target</p>
        <p className="my-0.5 text-[19px] font-bold tracking-tight">{delta > 0 ? '+' : delta < 0 ? '−' : ''}{decimal(Math.abs(delta))} <span className="text-sm font-medium text-muted">kg</span></p>
        <p className={label}>{delta === 0 ? 'Target tercapai' : `Target ${fmt(body.target)} kg`}</p>
      </div>
    </div>
    <div className="mt-4 border-t border-line pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-sm"><p className="font-semibold">BMI <span className="ml-1 text-base font-bold">{decimal(bmi)}</span></p><span className={`font-semibold ${active.text}`}>{active.name}</span></div>
      <div className="relative mt-2.5" aria-hidden="true">
        <div className="grid grid-cols-4 gap-0.5 rounded-full">
          {bmiRanges.map((r, i) => <span key={r.name} className={`h-1.5 rounded-sm ${i === rangeIndex ? r.fill : 'bg-[#3F3F46]'}`} />)}
        </div>
        <span className="absolute -top-[3px] h-3 w-[3px] -translate-x-1/2 rounded-full bg-bright ring-2 ring-panel" style={{ left: `${position}%` }} />
      </div>
      <div className="mt-2 grid grid-cols-4 gap-0.5 text-center text-sm text-muted" aria-hidden="true">
        {bmiRanges.map((r, i) => <span className={i === rangeIndex ? `${r.text} font-semibold` : ''} key={r.name}>{r.name}</span>)}
      </div>
    </div>
  </section>
}

function WeekStrip({ today, logs, overrides, revisions, skips }: { today: Date; logs: Log[]; overrides: ScheduleOverrides; revisions: PlanRevisions; skips: Skips }) {
  const dates = weekDates(today)
  const datesWithLogs = new Set(logs.map(log => dateKey(new Date(log.date))))
  const completed = dates.filter(d => datesWithLogs.has(dateKey(d))).length
  const target = dates.filter(d => programForDate(d, revisions, overrides).mode === 'train').length
  return <section aria-labelledby="week-title" className={`${panel} flex min-w-0 flex-col p-[18px] sm:p-5`}>
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
      <div><div className="flex items-center gap-2"><Icon name="calendar" className="text-accent" /><h2 id="week-title" className="text-[17px] font-bold tracking-[-0.025em]">Konsistensi Mingguan</h2></div>
        <p className={`${label} mt-1.5`}>{dateShort(dates[0])} – {dateShort(dates[6])}</p></div>
      <p className="rounded-md border border-line bg-ink px-2.5 py-1.5 text-sm text-muted"><strong className="text-bright">{completed}/{target}</strong> hari latihan</p>
    </div>
    <ol className="mt-4 grid flex-1 grid-cols-7 items-center gap-0.5 sm:gap-1.5" aria-label="Status latihan Senin sampai Minggu">
      {dates.map((date, i) => {
        const key = dateKey(date)
        const isToday = key === dateKey(today)
        const done = datesWithLogs.has(key)
        const rest = programForDate(date, revisions, overrides).mode === 'rest'
        const status = done ? 'Selesai' : rest ? 'Istirahat' : skips[key] ? 'Dilewati' : date < today && !isToday ? 'Belum tercatat' : 'Terjadwal'
        return <li key={key} aria-current={isToday ? 'date' : undefined} title={`${dayLabel(date, true)} · ${status}`} className={`flex min-w-0 flex-col items-center gap-2 rounded-lg border py-2.5 ${isToday ? 'border-[#25624D] bg-[#11271F]' : 'border-transparent'}`}>
          <span className={`text-sm ${isToday ? 'font-bold text-accent' : 'text-muted'}`}>{weekdays[i]}</span>
          <span className="sr-only">{status}{isToday ? ', hari ini' : ''}</span>
          <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full ${done ? 'bg-accent text-ink' : rest ? 'bg-raised text-muted' : 'border border-[#55555C] text-muted'}`}>
            {done ? <Icon name="check" size={15} /> : rest ? <span className="h-0.5 w-2 rounded bg-current" /> : <span className={`size-1.5 rounded-full ${isToday ? 'bg-accent' : 'bg-current'}`} />}
          </span>
        </li>
      })}
    </ol>
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 border-t border-line pt-3.5 text-sm text-muted sm:gap-x-4">
      <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full bg-accent" /> Selesai</span>
      <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-0.5 w-2 rounded bg-muted" /> Istirahat</span>
      <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full border border-muted" /> Belum selesai</span>
      <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-[2px] border border-accent" /> Hari ini</span>
    </div>
  </section>
}

async function scalePhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) throw new Error('invalid photo')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const ratio = Math.min(1, 560 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('photo unavailable')
    context.fillStyle = '#121215'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', .78)
  } finally {
    URL.revokeObjectURL(url)
  }
}
function BodyForm({ body, onSave }: { body: BodyCheckIn; onSave: (next: BodyCheckIn) => void }) {
  const [image, setImage] = useState<string>()
  const [imageLoading, setImageLoading] = useState(false)
  const [error, setError] = useState('')
  const field = 'mt-1.5 min-h-11 w-full rounded-lg border border-line bg-ink px-3 text-bright'
  async function addPhoto(file?: File) {
    if (!file) return
    setImageLoading(true); setError('')
    try { setImage(await scalePhoto(file)) }
    catch { setError('Foto tidak bisa dibuka. Pilih JPG, PNG, atau WebP maksimal 12 MB.') }
    finally { setImageLoading(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (imageLoading) return
    const data = new FormData(event.currentTarget)
    const next: BodyCheckIn = { kg: Number(data.get('kg')), height: Number(data.get('height')), target: Number(data.get('target')), date: new Date().toISOString(), photo: image }
    try { localStorage.setItem(bodyKey, JSON.stringify(next)) }
    catch { setError('Catatan belum tersimpan. Periksa penyimpanan browser atau coba simpan tanpa foto.'); return }
    onSave(next)
  }
  return <form onSubmit={submit} className="space-y-4">
    <p className={label}>Perbarui berat, tinggi, dan targetmu. Foto opsional hanya disimpan di browser ini.</p>
    <label className="block text-sm font-semibold">Berat saat ini (kg)<input className={field} type="number" name="kg" inputMode="decimal" min="1" max="700" step="0.1" required defaultValue={body.kg} /></label>
    <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Tinggi (cm)<input className={field} type="number" name="height" inputMode="decimal" min="50" max="280" step="0.1" required defaultValue={body.height} /></label>
      <label className="text-sm font-semibold">Target berat (kg)<input className={field} type="number" name="target" inputMode="decimal" min="1" max="700" step="0.1" required defaultValue={body.target} /></label></div>
    <div>
      <p id="scale-photo-label" className="text-sm font-semibold">Foto timbangan <span className="font-normal text-muted">(opsional)</span></p>
      <input aria-labelledby="scale-photo-label" type="file" accept="image/jpeg,image/png,image/webp" disabled={imageLoading} onChange={e => { void addPhoto(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} className="peer sr-only" id="scale-photo" />
      <label htmlFor="scale-photo" className={`${secondary} mt-1.5 cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent`}><Icon name="camera" size={17} /> {imageLoading ? 'Memproses foto…' : image ? 'Ganti foto' : 'Pilih foto'}</label>
      {image ? <div className="mt-3 flex items-center gap-3"><img src={image} alt="Pratinjau foto timbangan baru" className="size-16 rounded-lg border border-line object-cover" /><button type="button" disabled={imageLoading} onClick={() => { setImage(undefined); setError('') }} className={`${secondary} text-muted`}>Hapus foto</button></div> : body.photo && <div className="mt-3 flex items-center gap-3"><img src={body.photo} alt="Foto timbangan dari catatan terakhir" className="size-12 rounded-lg border border-line object-cover" /><span className={label}>Foto catatan terakhir. Tambahkan foto baru jika ingin menyertakannya pada catatan ini.</span></div>}
    </div>
    <p className={label}>BMI adalah perkiraan untuk orang dewasa dan tidak membedakan massa otot dari lemak.</p>
    {error && <p role="alert" className="text-sm text-[#F59E0B]">{error}</p>}
    <button type="submit" disabled={imageLoading} className={`${primary} w-full disabled:bg-raised disabled:text-muted`}>Simpan Catatan</button>
  </form>
}

type Missed = { date: Date; title: string; reason?: SkipReason }
function TodayView({ today, program, draft, skipped, missed, target, feedback, completed, isOverriddenToday, onStart, onSkip, onRestore, onPlan, onAddTodayLift, onRemoveTodayLift, onResetToday }: {
  today: Date; program: DayPlan; draft: Draft | null; skipped?: Skips[string]; missed: Missed[]; target: Treadmill; feedback: string; completed: boolean; isOverriddenToday: boolean;
  onStart: () => void; onSkip: () => void; onRestore: () => void; onPlan: () => void; onAddTodayLift: () => void; onRemoveTodayLift: (index: number) => void; onResetToday: () => void
}) {
  const plan = draft || program.mode === 'train'
  const title = draft ? draft.title ?? splitTitle(draft.plan) : program.title
  const preview = draft ? draft.work.map(w => ({ name: w.name, target: exerciseInfo(w.name)?.target ?? w.muscle, sets: w.sets.length, reps: w.targetReps ?? exerciseInfo(w.name)?.reps ?? w.sets[0]?.reps ?? 0, checked: w.sets.every(s => s.done) }))
    : program.lifts.map(e => ({ name: e.name, target: exerciseInfo(e.name)?.target, sets: e.sets, reps: e.reps, checked: false }))
  const [photo, setPhoto] = useState(true)
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div><h1 className="text-[28px] font-extrabold tracking-[-0.045em] sm:text-[34px]">Latihan Hari Ini</h1><p className={`${label} mt-0.5`}>Tinjau target sebelum mulai mencatat set.</p></div>
      <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-muted"><Icon name="calendar" size={16} /> {dayLabel(today, true)}</div>
    </div>
    {feedback && <p role="status" className={`${panel} px-4 py-3 text-sm text-accent`}>{feedback}</p>}
    {missed.length > 0 && <details className="group rounded-xl border border-[#403526] bg-[#171510]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-xl px-4 text-sm [&::-webkit-details-marker]:hidden">
        <Icon name="warning" size={17} className="shrink-0 text-[#F59E0B]" /><span className="font-semibold text-[#F6CE87]">Jadwal Terlewat</span><span className="ml-auto text-sm text-muted">{missed.length} sesi</span><Icon name="chevron" size={16} className="shrink-0 text-muted group-open:rotate-90" />
      </summary>
      <ul className="space-y-2 border-t border-[#403526] px-4 py-3 text-sm text-muted">
        {missed.map(m => <li key={dateKey(m.date)} className="flex flex-wrap justify-between gap-x-4 gap-y-1"><span className="font-semibold text-bright">{m.title} · {dateShort(m.date)}</span><span>{m.reason ?? 'Tidak ada sesi tercatat'}</span></li>)}
      </ul>
    </details>}
    <section className={`${panel} relative isolate overflow-hidden bg-[#151518]`}>
      {photo && <img src="/gym-hero.webp" alt="" onError={() => setPhoto(false)} className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#121215_0%,#121215_22%,#121215e8_58%,#12121560_100%)] sm:bg-[linear-gradient(90deg,#121215_0%,#121215_26%,#121215e8_50%,#12121526_100%)]" />
      <div className="px-5 py-5 sm:px-7 sm:py-6">
        <p className="mb-2 flex items-center gap-2 text-sm font-bold tracking-[0.12em] text-accent uppercase"><span className="size-1.5 rounded-full bg-accent" /> {draft ? 'Sesi berlangsung' : skipped ? 'Sesi dilewati' : plan ? 'Split hari ini' : 'Pemulihan aktif'}</p>
        <h2 className="text-[30px] leading-tight font-extrabold tracking-[-0.05em] break-words sm:text-[40px]">{plan ? title : 'Hari Istirahat'}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#D4D4D8]">
          {plan ? <><span className="inline-flex items-center gap-1.5"><Icon name="clock" size={17} /> ±{draft?.estimate ?? (draft ? plans[draft.plan].minutes : estimateWorkout(program, target))} menit</span><span className="inline-flex items-center gap-1.5"><Icon name="lift" size={17} /> {preview.length} gerakan</span>{completed && !draft && <span className="inline-flex items-center gap-1.5 text-accent"><Icon name="check" size={17} /> Sesi sudah tercatat</span>}</> : <span className="min-w-0 break-words">{recoveryText(program)}{program.recovery.note ? ` · ${program.recovery.note}` : ''}</span>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!plan ? <button type="button" onClick={onPlan} className={secondary}>Lihat Jadwal <Icon name="arrow" size={16} /></button> : skipped && !draft ?
            <><span className="text-sm text-muted">{skipped.reason}</span><button type="button" className={secondary} onClick={onRestore}>Batalkan Lewati</button></> : <>
              <button type="button" onClick={onStart} className={primary}><Icon name="play" size={16} /> {draft ? 'Lanjutkan Latihan' : 'Mulai Latihan'} <Icon name="arrow" size={16} className="ml-1" /></button>
              {!draft && !completed && <button type="button" onClick={onSkip} className={`${ghost} text-[#D4D4D8]`}>Lewati Hari Ini</button>}
            </>}
        </div>
      </div>
    </section>
    {plan && <>
      <section className={`${panel} px-4 sm:px-5`} aria-labelledby="exercise-preview">
        <div className="flex min-h-[62px] flex-wrap items-center justify-between gap-2 border-b border-line py-2">
          <div>
            <h2 id="exercise-preview" className="flex items-center gap-2 text-[17px] font-bold tracking-tight"><Icon name="list" size={19} className="text-accent" /> Daftar Latihan</h2>
            {isOverriddenToday && <p className="text-xs text-accent mt-0.5">Diubah khusus hari ini (jadwal minggu depan tetap normal) · <button type="button" onClick={onResetToday} className="underline hover:text-bright">Reset</button></p>}
          </div>
          <div className="flex items-center gap-2">
            {!draft && <button type="button" onClick={onAddTodayLift} className={`${ghost} px-2 text-xs text-accent`}><Icon name="plus" size={15} /> Khusus Hari Ini</button>}
            <span className="shrink-0 text-sm text-muted">Set × Reps</span>
          </div>
        </div>
        <ol className="divide-y divide-line">
          {preview.map((e, i) => <li key={e.name} className="flex min-h-[59px] items-center gap-3 py-2">
            <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-lg border text-sm font-semibold ${e.checked ? 'border-[#235442] bg-[#10271F] text-accent' : 'border-line bg-raised text-muted'}`}>{e.checked ? <Icon name="check" size={16} /> : String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0 flex-1"><p className="text-sm font-bold">{e.name}{e.checked && <span className="sr-only">, selesai</span>}</p><p className={`mt-0.5 ${label}`}>{e.target}</p></div>
            <span className="shrink-0 rounded-md border border-line bg-ink px-2.5 py-1 text-sm font-semibold">{e.sets} <span className="text-muted">×</span> {e.reps}</span>
            {!draft && isOverriddenToday && <button type="button" onClick={() => onRemoveTodayLift(i)} aria-label={`Hapus ${e.name} khusus hari ini`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-[#F5A8AF]"><Icon name="close" size={15} /></button>}
          </li>)}
        </ol>
      </section>
      <section className={`${panel} p-4 sm:px-5`} aria-labelledby="treadmill-preview">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#235442] bg-[#10271F] text-accent"><Icon name="treadmill" size={19} /></span><div><h2 id="treadmill-preview" className="font-bold">Target Treadmill</h2><p className={label}>{target.minutes > 0 ? 'Jalan ringan setelah latihan · opsional' : 'Tidak ada target treadmill untuk split ini'}</p></div></div>
          {target.minutes > 0 && <TreadmillTargets target={target} />}
        </div>
      </section>
    </>}
  </div>
}

const treadmillFields: { key: keyof Treadmill; title: string; unit: string; max: number; step: number }[] = [
  { key: 'minutes', title: 'Durasi', unit: 'menit', max: 240, step: 1 },
  { key: 'incline', title: 'Incline', unit: '%', max: 40, step: 0.1 },
  { key: 'speed', title: 'Kecepatan', unit: 'km/j', max: 30, step: 0.1 },
]
function TreadmillTargets({ target }: { target: Treadmill }) {
  return <dl className="grid grid-cols-3 gap-x-2 gap-y-2 text-sm sm:gap-x-4">{treadmillFields.map(f => <div key={f.key} className="min-w-0 rounded-md border border-line bg-ink px-2.5 py-1.5"><dt className="text-muted">{f.title}</dt><dd className="font-bold">{fmt(target[f.key])}<span className="ml-1 font-medium text-muted">{f.unit}</span></dd></div>)}</dl>
}
function WorkoutView({ draft, elapsed, restLeft, done, all, target, onExit, onFinish, onAdjust, onSet, onCheck, onAddSet, onMenu, onAdd, onTreadmill }: {
  draft: Draft; elapsed: number; restLeft: number; done: number; all: number; target: Treadmill;
  onExit: () => void; onFinish: () => void; onAdjust: (seconds: number | null) => void;
  onSet: (exercise: number, set: number, change: Partial<Set>) => void; onCheck: (exercise: number, set: number) => void;
  onAddSet: (exercise: number) => void; onMenu: (exercise: number) => void; onAdd: () => void; onTreadmill: (change: Partial<Treadmill>) => void
}) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  return <div className="min-h-dvh">
    <header className="sticky top-0 z-20 border-b border-line bg-ink pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-[824px] items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6">
        <button type="button" onClick={onExit} aria-label="Kembali ke tab Latihan, sesi tetap aktif" className={`${ghost} size-11 shrink-0 px-0`}><Icon name="back" size={19} /></button>
        <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-accent">Sesi aktif</p><h1 tabIndex={-1} ref={title} className="text-[15px] leading-tight font-bold tracking-tight break-words outline-none sm:text-xl">{draft.title ?? splitTitle(draft.plan)}</h1></div>
        <span aria-label={`Waktu latihan ${timerText(elapsed)}`} className="flex shrink-0 items-center gap-1.5 text-sm font-bold"><Icon name="clock" size={16} className="hidden text-accent sm:block" />{timerText(elapsed)}</span>
        <button type="button" onClick={onFinish} className={`${primary} shrink-0 px-3`}>Selesai</button>
      </div>
      {restLeft > 0 && <div className="mx-auto flex max-w-[824px] justify-center px-3 pb-2">
        <div className="flex min-w-0 flex-wrap items-center justify-center gap-x-1 rounded-full border border-[#235442] bg-[#10271F] px-2 sm:gap-x-2 sm:px-3" role="group" aria-label="Timer istirahat">
          <span className="flex items-center gap-1.5 px-1 text-sm font-bold text-accent"><Icon name="clock" size={15} /><span className="hidden text-bright sm:inline">Istirahat</span>{timerText(restLeft)}</span>
          <button type="button" aria-label="Kurangi 15 detik" onClick={() => onAdjust(-15)} className={`${ghost} min-w-11 px-1.5`}>−15s</button>
          <button type="button" aria-label="Tambah 15 detik" onClick={() => onAdjust(15)} className={`${ghost} min-w-11 px-1.5`}>+15s</button>
          <button type="button" aria-label="Lewati istirahat" onClick={() => onAdjust(null)} className={`${ghost} px-2 text-accent`}>Skip</button>
        </div>
      </div>}
    </header>
    <main className="mx-auto max-w-[824px] space-y-4 px-4 pt-5 pb-[max(28px,env(safe-area-inset-bottom))] sm:px-6">
      <div className={`${panel} flex flex-wrap items-center justify-between gap-2 px-4 py-3`}>
        <div><h2 className="text-base font-bold">Set Latihan</h2><p className={`${label} mt-0.5`}>Angka redup diambil dari sesi sebelumnya.</p></div>
        <div className="min-w-[110px] text-right text-sm text-muted"><strong className="text-accent">{done}</strong> / {all} set selesai<div aria-hidden="true" className="mt-1.5 h-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent" style={{ width: `${all ? done / all * 100 : 0}%` }} /></div></div>
      </div>
      {draft.work.map((w, wi) => <section key={w.name} className={`${panel} px-4 py-3 sm:px-5`}>
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-raised text-sm font-bold text-muted">{String(wi + 1).padStart(2, '0')}</span>
          <div className="min-w-0 flex-1"><h2 className="font-bold">{w.name}</h2><p className={label}>{exerciseInfo(w.name)?.target ?? w.muscle}</p></div>
          <button type="button" onClick={() => onMenu(wi)} aria-label={`Opsi ${w.name}`} aria-haspopup="dialog" className={`${ghost} size-11 shrink-0 px-0`}><Icon name="more" size={22} /></button>
        </div>
        <div className="mt-3 grid grid-cols-[2.2rem_minmax(0,1fr)_minmax(0,1fr)_3.15rem] items-center gap-x-2 gap-y-2 text-sm text-muted sm:gap-x-3">
          <span className="font-semibold">SET</span><span className="font-semibold">BEBAN (KG)</span><span className="font-semibold">REPS</span><span className="text-center font-semibold">CHECK</span>
          {w.sets.map((s, si) => <div className="contents" key={si}>
            <span className={`font-semibold ${s.done ? 'text-accent' : ''}`}>{si + 1}</span>
            <input aria-label={`${w.name} set ${si + 1}: beban dalam kg`} inputMode="decimal" type="number" min="0" step="any" defaultValue={s.kg} onChange={e => onSet(wi, si, { kg: Math.max(0, e.currentTarget.valueAsNumber || 0), editedKg: true })} onBlur={e => { e.currentTarget.value = String(s.kg) }} className={`${field} ${s.prior && !s.editedKg && !s.done ? 'text-muted' : ''}`} />
            <input aria-label={`${w.name} set ${si + 1}: repetisi`} inputMode="numeric" type="number" min="1" step="1" defaultValue={s.reps} onChange={e => { const reps = Math.max(0, Math.floor(e.currentTarget.valueAsNumber || 0)); onSet(wi, si, { reps, editedReps: true, done: reps > 0 && s.done }) }} onBlur={e => { e.currentTarget.value = s.reps ? String(s.reps) : '' }} className={`${field} ${s.prior && !s.editedReps && !s.done ? 'text-muted' : ''}`} />
            <button type="button" disabled={!s.reps} aria-label={`Set ${si + 1} ${w.name} selesai`} aria-pressed={s.done} onClick={() => onCheck(wi, si)} className={`grid min-h-11 min-w-11 place-items-center rounded-lg border disabled:cursor-not-allowed disabled:text-muted ${s.done ? 'border-accent bg-accent text-ink' : 'border-line bg-raised text-muted hover:border-accent hover:text-accent'}`}><Icon name="check" size={19} /></button>
          </div>)}
        </div>
        <button type="button" onClick={() => onAddSet(wi)} className={`${ghost} mt-1 px-0 text-accent`}><Icon name="plus" size={16} /> Tambah set</button>
      </section>)}
      <section className={`${panel} p-4 sm:p-5`}>
        <h2 className="flex items-center gap-2 font-bold"><Icon name="treadmill" size={19} className="text-accent" /> Catatan Treadmill</h2>
        <p className={`${label} mt-1`}>{target.minutes > 0 ? `Opsional. Target: ${fmt(target.minutes)} menit · ${fmt(target.incline)}% · ${fmt(target.speed)} km/j.` : 'Opsional. Tidak ada target untuk sesi ini.'} Isi durasi hanya jika dilakukan.</p>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">{treadmillFields.map(f => <label key={f.key} className="min-w-0 text-sm text-muted">{f.title} <span className="inline-block">({f.unit})</span>
          <input type="number" inputMode={f.step === 1 ? 'numeric' : 'decimal'} min="0" max={f.max} step={f.step} defaultValue={draft.treadmill?.[f.key]} placeholder={f.key === 'minutes' ? '—' : String(target[f.key])} onChange={e => onTreadmill({ [f.key]: Number.isFinite(e.currentTarget.valueAsNumber) ? Math.min(f.max, Math.max(0, e.currentTarget.valueAsNumber)) : f.key === 'minutes' ? 0 : target[f.key] })} onBlur={e => { if (e.currentTarget.value && draft.treadmill) e.currentTarget.value = String(draft.treadmill[f.key]) }} className={`${field} mt-1.5 placeholder:text-muted`} />
        </label>)}</div>
      </section>
      <button type="button" onClick={onAdd} className={`${secondary} w-full border-dashed border-[#365448] text-accent`}><Icon name="plus" size={18} /> Tambah Latihan</button>
    </main>
  </div>
}

function ExercisePicker({ work, swap, onChoose }: { work: Work[]; swap?: number; onChoose: (e: Exercise) => void }) {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('Semua')
  const [creating, setCreating] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState('Dada')
  const [customPattern, setCustomPattern] = useState('Dorong horizontal')
  const [customKg, setCustomKg] = useState('20')
  const [customReps, setCustomReps] = useState('10')
  const [aiAdvice, setAiAdvice] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const muscles = ['Semua', 'Dada', 'Punggung', 'Bahu', 'Lengan', 'Kaki']
  const patternChoices = ['Dorong horizontal', 'Dorong miring (30°)', 'Isolasi dada', 'Dorong vertikal', 'Abduksi bahu', 'Bahu belakang', 'Tarik vertikal', 'Tarik horizontal', 'Dominan lutut', 'Hip hinge', 'Fleksi lutut', 'Adduksi pinggul', 'Abduksi pinggul', 'Fleksi siku', 'Ekstensi siku', 'Fleksi tulang belakang']
  const other = work.filter((_, i) => i !== swap)
  const matches = catalog.filter(e => (muscle === 'Semua' || muscle === e.muscle) && `${e.name} ${e.target} ${e.pattern} ${e.muscle}`.toLowerCase().includes(query.trim().toLowerCase()) && !work.some(w => w.name === e.name))

  const handleCreateCustom = (e: FormEvent) => {
    e.preventDefault()
    const cleanName = customName.trim()
    if (!cleanName) return
    const existing = exerciseInfo(cleanName)
    if (existing) {
      onChoose(existing)
      return
    }
    const newExercise: Exercise = {
      name: cleanName,
      muscle: customMuscle,
      target: `${customMuscle} (Custom)`,
      pattern: customPattern,
      kg: Math.max(0, Number(customKg) || 0),
      reps: Math.max(1, Number(customReps) || 10),
      rest: 90,
      note: 'Gerakan custom buatanmu sendiri.',
    }
    registerCustomExercise(newExercise)
    onChoose(newExercise)
  }

  const askSwapAdvice = async () => {
    setAiLoading(true)
    setAiError(null)
    try {
      const res = await requestAiCoach('swap_advice', {
        currentExercise: swap !== undefined ? work[swap]?.name : undefined,
        existingMenu: other.map(w => ({ name: w.name, muscle: w.muscle })),
        candidates: matches.slice(0, 4).map(e => ({ name: e.name, muscle: e.muscle, target: e.target, pattern: e.pattern })),
      })
      setAiAdvice(res.reply)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal memuat saran AI Coach.')
    } finally {
      setAiLoading(false)
    }
  }

  if (creating) {
    return <form onSubmit={handleCreateCustom} className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">Buat Gerakan Sendiri</p>
        <button type="button" onClick={() => setCreating(false)} className={`${ghost} text-xs`}>← Kembali ke daftar</button>
      </div>
      <div>
        <label className="mb-1 block text-xs text-muted">Nama Gerakan</label>
        <input type="text" required value={customName} onChange={e => setCustomName(e.target.value)} placeholder="Contoh: Chest Press Machine / Smith Squat" className={field} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs text-muted">Otot Utama</label>
          <select value={customMuscle} onChange={e => setCustomMuscle(e.target.value)} className={field}>
            {['Dada', 'Punggung', 'Bahu', 'Lengan', 'Kaki'].map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Pola Gerakan</label>
          <select value={customPattern} onChange={e => setCustomPattern(e.target.value)} className={field}>
            {patternChoices.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs text-muted">Beban Awal (kg)</label>
          <input type="number" step="0.5" min="0" value={customKg} onChange={e => setCustomKg(e.target.value)} className={field} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Target Repetisi</label>
          <input type="number" min="1" max="50" value={customReps} onChange={e => setCustomReps(e.target.value)} className={field} />
        </div>
      </div>
      <button type="submit" className={`${primary} w-full`}>Simpan &amp; Tambahkan</button>
    </form>
  }

  return <div className="space-y-3">
    <div className="flex gap-2">
      <label className="relative block flex-1"><Icon name="search" size={17} className="pointer-events-none absolute top-3.5 left-3 text-muted" /><span className="sr-only">Cari gerakan</span><input type="search" placeholder="Cari gerakan atau otot" value={query} onChange={e => setQuery(e.target.value)} className={`${field} pl-9`} /></label>
      <button type="button" onClick={() => { setCustomName(query.trim()); setCreating(true) }} className={`${secondary} shrink-0 text-accent border-[#235442]`}><Icon name="plus" size={16} /> Buat Sendiri</button>
    </div>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter otot">{muscles.map(m => <button type="button" key={m} aria-pressed={muscle === m} onClick={() => setMuscle(m)} className={`min-h-11 rounded-full border px-3 text-sm font-semibold ${muscle === m ? 'border-[#235442] bg-[#10271F] text-accent' : 'border-line text-muted hover:bg-raised'}`}>{m}</button>)}</div>
    <p className={label}>Pola serupa bisa menambah beban pada otot yang sama. Pertimbangkan total set sebelum menambah gerakan.</p>
    {matches.length > 0 && <div className="space-y-2">
      <button type="button" disabled={aiLoading} onClick={askSwapAdvice} className={`${secondary} w-full border-[#235442] text-accent disabled:opacity-60`}>
        {aiLoading ? 'AI Coach sedang menganalisis...' : swap !== undefined ? 'Tanya AI Coach: Mana Lebih Efektif?' : 'Tanya AI Coach: Rekomendasi Gerakan'}
      </button>
      {aiError && <p className="rounded-lg border border-[#4D2A2E] bg-[#1F1215] px-3 py-2 text-xs text-[#F5A8AF]">{aiError}</p>}
      {aiAdvice && <div className="whitespace-pre-line rounded-lg border border-[#235442] bg-[#10271F] px-3 py-2.5 text-xs leading-relaxed text-bright">{aiAdvice}</div>}
    </div>}
    <ul className="divide-y divide-line border-y border-line">{matches.map(e => {
      const overlap = other.some(w => exerciseInfo(w.name)?.pattern === e.pattern)
      return <li key={e.name}><button type="button" onClick={() => onChoose(e)} className="flex min-h-14 w-full items-center gap-2 rounded-md px-1.5 py-2 text-left hover:bg-raised">
        <div className="min-w-0 flex-1"><span className="block text-sm font-bold">{e.name}</span><span className={`block ${label}`}>{e.target} · {e.pattern}</span>{overlap && <span className="mt-1 inline-flex items-center gap-1 rounded border border-[#403526] bg-[#171510] px-1.5 py-0.5 text-sm text-[#F6CE87]"><Icon name="warning" size={14} /> Pola serupa</span>}</div>
        <Icon name={swap === undefined ? 'plus' : 'swap'} size={18} className="shrink-0 text-accent" />
      </button></li>
    })}</ul>
    {!matches.length && <p role="status" className={label}>Tidak ada gerakan baru yang cocok dengan filter ini.</p>}
  </div>
}
function FinishForm({ setCount, minutes, work, splitName, onSave, onDiscard }: { setCount: number; minutes: number; work: Work[]; splitName: string; onSave: (reflection: Reflection) => void; onDiscard: () => void }) {
  const [feeling, setFeeling] = useState<Feeling>()
  const [fatigue, setFatigue] = useState<Fatigue[]>([])
  const [aiAdvice, setAiAdvice] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const canSave = setCount > 0 || minutes > 0

  const askCoachEval = async () => {
    setAiLoading(true)
    setAiError(null)
    try {
      const res = await requestAiCoach('missed_target', {
        splitName,
        feeling: feeling ?? 'Belum dipilih',
        fatigueReasons: fatigue,
        exercises: work.map(w => ({
          name: w.name,
          completedSets: w.sets.filter(s => s.done).length,
          totalSets: w.sets.length,
          sets: w.sets.filter(s => s.done).map(s => `${s.kg}kg x ${s.reps}`),
        })),
        treadmillMinutes: minutes,
      })
      setAiAdvice(res.reply)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal meminta evaluasi AI Coach.')
    } finally {
      setAiLoading(false)
    }
  }

  return <div className="space-y-4">
    <p className={label}>{canSave ? `${setCount} set selesai${minutes ? ` · ${fmt(minutes)} menit treadmill` : ''}. Set yang tidak dicentang tidak masuk volume.` : 'Belum ada set selesai atau durasi treadmill. Tutup panel untuk melanjutkan pencatatan.'}</p>
    {canSave && <>
      <fieldset><legend className="mb-2 text-sm font-bold">Bagaimana rasanya sesi ini?</legend><div className="grid grid-cols-3 gap-2">{feelings.map(f => <button type="button" key={f} aria-pressed={feeling === f} onClick={() => setFeeling(f)} className={feeling === f ? primary : secondary}>{f}</button>)}</div></fieldset>
      <fieldset><legend className="mb-2 text-sm font-bold">Kondisi &amp; faktor kelelahan</legend><div className="flex flex-wrap gap-2">{fatigueReasons.map(f => <button type="button" key={f} aria-pressed={fatigue.includes(f)} onClick={() => setFatigue(current => current.includes(f) ? current.filter(x => x !== f) : f === 'Fit' ? ['Fit'] : [...current.filter(x => x !== 'Fit'), f])} className={`min-h-11 rounded-full border px-3 text-sm font-semibold ${fatigue.includes(f) ? 'border-[#235442] bg-[#10271F] text-accent' : 'border-line text-muted hover:bg-raised'}`}>{f}</button>)}</div></fieldset>
      <div className="space-y-2">
        <button type="button" disabled={aiLoading} onClick={askCoachEval} className={`${secondary} w-full border-[#235442] text-accent disabled:opacity-60`}>
          {aiLoading ? 'AI Coach sedang mengevaluasi...' : 'Minta Evaluasi & Saran AI Coach'}
        </button>
        {aiError && <p className="rounded-lg border border-[#4D2A2E] bg-[#1F1215] px-3 py-2 text-xs text-[#F5A8AF]">{aiError}</p>}
        {aiAdvice && <div className="whitespace-pre-line rounded-lg border border-[#235442] bg-[#10271F] px-3 py-2.5 text-xs leading-relaxed text-bright">{aiAdvice}</div>}
      </div>
      <button type="button" disabled={!feeling || !fatigue.length} onClick={() => { if (feeling) onSave({ feeling, fatigue }) }} className={`${primary} w-full disabled:bg-raised disabled:text-muted`}>Simpan Sesi</button>
    </>}
    <button type="button" onClick={onDiscard} className={`${ghost} w-full`}>Akhiri tanpa menyimpan</button>
  </div>
}

const muscleGroups = ['Dada', 'Punggung', 'Bahu', 'Lengan', 'Kuadrisep', 'Hamstring', 'Glute'] as const
function directMuscles(lift: PlannedLift) {
  const exercise = exerciseInfo(lift.name)
  if (!exercise) return []
  return muscleGroups.filter(m => exercise.muscle === m || exercise.target.toLowerCase().includes(m.toLowerCase()))
}
const volumeZones = [
  { title: 'Under', min: 0, max: 6, text: 'text-muted', fill: 'bg-muted' },
  { title: 'MEV', min: 6, max: 10, text: 'text-accent', fill: 'bg-accent' },
  { title: 'Optimal', min: 10, max: 17, text: 'text-accent', fill: 'bg-accent' },
  { title: 'High', min: 17, max: 21, text: 'text-[#F59E0B]', fill: 'bg-[#F59E0B]' },
  { title: 'Overtrain', min: 21, max: 26, text: 'text-[#F43F5E]', fill: 'bg-[#F43F5E]' },
]
function ScienceAudit({ week }: { week: DayPlan[] }) {
  const lifts = week.map(d => d.mode === 'train' ? d.lifts : [])
  const muscleSets = muscleGroups.map(name => ({ name, sets: lifts.flat().reduce((sum, lift) => sum + (directMuscles(lift).includes(name) ? lift.sets : 0), 0) }))
  const alerts: string[] = []
  const patterns = (items: PlannedLift[]) => items.map(l => exerciseInfo(l.name)?.pattern).filter((p): p is string => !!p)
  const stressingRecovery = (p: DayPlan) => p.mode === 'rest' && (
    (['running', 'sports'].includes(p.recovery.activity) && p.recovery.minutes >= 20) ||
    (['cycling', 'treadmill'].includes(p.recovery.activity) && p.recovery.minutes >= 45)
  )
  const hasLegs = (items: PlannedLift[]) => items.some(l => exerciseInfo(l.name)?.muscle === 'Kaki')
  week.forEach((p, i) => {
    const next = (i + 1) % week.length
    const todayPatterns = patterns(lifts[i])
    const nextPatterns = patterns(lifts[next])
    const repeats = [...new Set(todayPatterns.filter((pattern, index) => todayPatterns.indexOf(pattern) !== index))]
    const overlap = [...new Set(todayPatterns.filter(pattern => nextPatterns.includes(pattern)))]
    const sameMuscle = [...new Set(lifts[i].flatMap(directMuscles))].filter(m => lifts[next].some(l => directMuscles(l).includes(m)))
    if (repeats.length) alerts.push(`${weekdays[i]}: pola ${repeats.join(', ').toLowerCase()} berulang dalam satu sesi.`)
    if (overlap.length) alerts.push(`${weekdays[i]}–${weekdays[next]}: pola ${overlap.join(', ').toLowerCase()} berulang.`)
    else if (sameMuscle.length) alerts.push(`${weekdays[i]}–${weekdays[next]}: ${sameMuscle.join(', ').toLowerCase()} tanpa jeda sehari.`)
    if ((hasLegs(lifts[i]) && stressingRecovery(week[next])) || (stressingRecovery(p) && hasLegs(lifts[next]))) alerts.push(`${weekdays[i]}–${weekdays[next]}: kardio berdekatan dengan latihan kaki.`)
    if (p.mode === 'train' && !p.lifts.length) alerts.push(`${weekdays[i]}: hari latihan belum memiliki gerakan.`)
  })
  const severe = muscleSets.some(m => m.sets >= 21)
  const warning = alerts.length > 0 || muscleSets.some(m => m.sets < 6 || m.sets >= 17)
  const status = severe ? { title: 'Overtrain', className: 'border-[#66333F] bg-[#2D161D] text-[#F43F5E]' } : warning ? { title: 'Warning', className: 'border-[#594121] bg-[#251C10] text-[#F59E0B]' } : { title: 'Optimal', className: 'border-[#235442] bg-[#10271F] text-accent' }
  return <details open className={`${panel} group self-start`}>
    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-2.5 rounded-xl px-4 sm:px-5 [&::-webkit-details-marker]:hidden">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-raised text-accent"><Icon name="pulse" size={19} /></span>
      <span className="min-w-0 flex-1 text-[17px] font-bold tracking-tight">Audit Sains</span>
      <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-sm font-semibold ${status.className}`}><span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{status.title}</span>
      <Icon name="chevron" size={16} className="shrink-0 text-muted group-open:rotate-90" />
    </summary>
    <div className="space-y-4 border-t border-line p-4 sm:p-5">
      <div><h3 className="text-sm font-bold">Volume Otot Mingguan</h3><p className={`${label} mt-1`}>Set terencana per kelompok otot utama</p></div>
      <ul className="space-y-3.5">{muscleSets.map(m => {
        const zoneIndex = volumeZones.reduce((match, z, i) => m.sets >= z.min ? i : match, 0)
        const zone = volumeZones[zoneIndex]
        return <li key={m.name}>
          <div className="mb-1.5 flex justify-between gap-2 text-sm"><span className="font-semibold">{m.name}</span><span className="shrink-0"><span className={`font-semibold ${zone.text}`}>{zone.title}</span><span className="ml-2 text-muted">{m.sets} set</span></span></div>
          <div aria-hidden="true" className="grid grid-cols-5 gap-1">{volumeZones.map((z, i) => <span key={z.title} className="h-1.5 overflow-hidden rounded-sm bg-[#343439]"><span className={`block h-full rounded-sm ${zone.fill}`} style={{ width: `${i < zoneIndex ? 100 : i === zoneIndex ? Math.max(0, Math.min(100, (m.sets - z.min) / (z.max - z.min) * 100)) : 0}%` }} /></span>)}</div>
        </li>
      })}</ul>
      <ul aria-label="Rentang panduan set mingguan" className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">{volumeZones.map((z, i) => <li key={z.title}>{z.title} <span className="font-semibold text-bright">{i === volumeZones.length - 1 ? `${z.min}+` : `${z.min}–${z.max - 1}`}</span></li>)}</ul>
      <div className="border-t border-line pt-3.5"><h3 className="mb-2 text-sm font-bold">Pola Gerak &amp; Pemulihan</h3>
        {alerts.length ? <ul className="space-y-2">{alerts.map(message => <li key={message} className="flex items-start gap-2 rounded-lg border border-[#403526] bg-[#171510] px-2.5 py-2 text-sm text-[#F6CE87]"><Icon name="warning" size={16} className="mt-0.5 shrink-0" />{message}</li>)}</ul> : <p className="flex items-center gap-2 text-sm text-muted"><Icon name="check" size={17} className="text-accent" /> Tidak ada konflik yang terdeteksi.</p>}
      </div>
      <p className={label}>Rentang ini adalah panduan, bukan diagnosis overtraining. MEV berarti volume efektif minimum; kebutuhan tiap orang berbeda.</p>
    </div>
  </details>
}

type PlanSheet = { type: 'plan-name' | 'plan-treadmill' | 'plan-recovery'; date: Date } | { type: 'plan-add'; date: Date } | { type: 'plan-lift'; date: Date; index: number }
function PlanView({ today, week, overrides, revisions, logs, onChange, onSheet, onGuide }: {
  today: Date; week: DayPlan[]; overrides: ScheduleOverrides; revisions: PlanRevisions;
  logs: Log[];
  onChange: (date: Date, next: DayPlan) => void; onSheet: (sheet: PlanSheet) => void; onGuide: () => void
}) {
  const [index, setIndex] = useState(0)
  const [reorder, setReorder] = useState(false)
  const [message, setMessage] = useState('')
  const [dragged, setDragged] = useState<number | null>(null)
  const dayTabs = useRef<(HTMLButtonElement | null)[]>([])
  const dates = weekDates(today)
  const date = dates[index]
  const program = week[index]
  const treadmillTarget = program.treadmill ?? suggestedTreadmill(program.base, logs)
  const workoutDays = week.filter(p => p.mode === 'train').length
  const select = (i: number) => { setIndex(i); setReorder(false); setDragged(null); setMessage('') }
  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= program.lifts.length) return
    const lifts = [...program.lifts]
    const [item] = lifts.splice(from, 1)
    lifts.splice(to, 0, item)
    onChange(date, { ...program, lifts })
    setMessage(`${item.name} dipindah ke urutan ${to + 1}.`)
  }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-[28px] font-extrabold tracking-[-0.045em] sm:text-[34px]">Jadwal</h1><p className={`${label} mt-0.5`}>Susun latihan dan pemulihan untuk rutinitas mingguanmu.</p></div>
      <button type="button" onClick={onGuide} className={secondary}><Icon name="info" size={17} className="text-accent" /> Panduan Latihan</button>
    </div>
    <section aria-label="Pilih hari latihan" className={`${panel} p-3 sm:px-4`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1"><h2 className="flex items-center gap-2 text-sm font-bold"><Icon name="calendar" size={17} className="text-accent" /> Program Mingguan</h2><p className={label}>{workoutDays} hari latihan <span className="mx-1">·</span> {7 - workoutDays} hari istirahat</p></div>
      <div className="overflow-x-auto p-1">
        <div className="grid min-w-[308px] grid-cols-7 sm:gap-2" role="tablist" aria-label="Hari dalam seminggu">
          {weekdays.map((name, i) => <button key={name} id={`plan-day-${i}`} ref={node => { dayTabs.current[i] = node }} role="tab" type="button" onClick={() => select(i)}
            onKeyDown={event => {
              const next = event.key === 'ArrowRight' ? (i + 1) % weekdays.length : event.key === 'ArrowLeft' ? (i + weekdays.length - 1) % weekdays.length : event.key === 'Home' ? 0 : event.key === 'End' ? weekdays.length - 1 : null
              if (next === null) return
              event.preventDefault()
              select(next)
              dayTabs.current[next]?.focus()
            }}
            tabIndex={i === index ? 0 : -1} aria-selected={i === index} aria-controls="plan-day-editor" aria-label={`${fullWeekdays[i]}, ${week[i].mode === 'train' ? 'hari latihan' : 'hari istirahat'}`} className={`flex min-h-[54px] flex-col items-center justify-center gap-1.5 rounded-full border text-sm font-bold ${i === index ? 'border-[#2B715A] bg-[#10271F] text-accent' : 'border-line bg-ink text-muted hover:bg-raised hover:text-bright'}`}>
            {name}<span aria-hidden="true" className={`size-1.5 rounded-full ${week[i].mode === 'train' ? (i === index ? 'bg-accent' : 'bg-muted') : 'border border-muted'}`} />
          </button>)}
        </div>
      </div>
    </section>
    <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
      <section id="plan-day-editor" role="tabpanel" className={`${panel} min-w-0 p-4 sm:p-5`} aria-labelledby={`plan-day-${index}`}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div><h2 id="plan-editor-title" className="text-xl font-extrabold tracking-tight">Rencana {fullWeekdays[index]}</h2><p className={`${label} mt-1`}>Berulang setiap {fullWeekdays[index]}</p></div>
          <div className="grid grid-cols-2 gap-0.5 rounded-lg border border-line bg-ink p-0.5" role="group" aria-label="Mode hari">
            {(['train', 'rest'] as const).map(mode => <button key={mode} type="button" aria-pressed={mode === program.mode} onClick={() => { if (mode !== program.mode) { onChange(date, { ...program, mode }); setReorder(false) } }} className={`min-h-11 whitespace-nowrap rounded-md px-2.5 text-sm font-bold ${mode === program.mode ? 'bg-raised text-bright' : 'text-muted hover:bg-panel'}`}>{mode === 'train' ? 'Hari Latihan' : 'Rest Day'}</button>)}
          </div>
        </div>
        {program.mode === 'train' ? <>
          <button type="button" onClick={() => onSheet({ type: 'plan-name', date })} aria-haspopup="dialog" className="flex min-h-[65px] w-full items-center gap-3 rounded-lg border border-line bg-ink px-3 py-2 text-left hover:bg-raised">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#235442] bg-[#10271F] text-accent"><Icon name="lift" size={18} /></span>
            <span className="min-w-0 flex-1"><span className={`block ${label}`}>Nama split</span><span className="block break-words font-bold">{program.title}</span></span><Icon name="edit" size={17} className="shrink-0 text-muted" />
          </button>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 border-b border-line">
            <h3 className="py-2 text-sm font-bold">Daftar Latihan <span className="ml-1 font-normal text-muted">· {program.lifts.length}</span></h3>
            <button type="button" aria-pressed={reorder} disabled={program.lifts.length < 2} onClick={() => setReorder(v => !v)} className={`${ghost} px-2 ${reorder ? 'text-accent' : ''} disabled:text-[#777780]`}><Icon name="list" size={16} />{reorder ? 'Selesai Mengurutkan' : 'Atur Urutan'}</button>
          </div>
          <p className="sr-only" role="status">{message}</p>
          <ol className="divide-y divide-line">
            {program.lifts.map((lift, i) => <li key={lift.name} draggable={reorder}
              onDragStart={e => { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; setDragged(i) }}
              onDragEnd={() => setDragged(null)}
              onDragOver={e => { if (reorder && dragged !== null) e.preventDefault() }}
              onDrop={e => { e.preventDefault(); if (reorder && dragged !== null) move(dragged, i); setDragged(null) }}
              className={`flex items-center gap-1 rounded-sm ${dragged === i ? 'bg-raised' : ''}`}>
              <button type="button" onClick={() => onSheet({ type: 'plan-lift', date, index: i })} aria-haspopup="dialog" className="flex min-h-[60px] min-w-0 flex-1 items-center gap-2.5 rounded-sm px-1 py-2 text-left hover:bg-raised">
                <span className="grid size-8 shrink-0 place-items-center rounded-md border border-line bg-ink text-sm font-semibold text-muted">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{lift.name}</span><span className={`block ${label}`}>{exerciseInfo(lift.name)?.target}</span>{reorder && <span className={`block ${label}`}>{lift.sets} × {lift.reps} · {lift.rest} dtk</span>}</span>
                {!reorder && <><span className="shrink-0 text-right text-sm font-semibold">{lift.sets} × {lift.reps}<span className={`block font-normal ${label}`}>{lift.rest} dtk</span></span><Icon name="chevron" size={16} className="shrink-0 text-muted" /></>}
              </button>
              {reorder && <div className="flex shrink-0"><button type="button" onClick={() => move(i, i - 1)} aria-label={`Pindah ${lift.name} ke atas`} disabled={i === 0} className={`${ghost} size-11 px-0 disabled:text-[#777780]`}><Icon name="up" size={17} /></button><button type="button" onClick={() => move(i, i + 1)} aria-label={`Pindah ${lift.name} ke bawah`} disabled={i === program.lifts.length - 1} className={`${ghost} size-11 px-0 disabled:text-[#777780]`}><Icon name="down" size={17} /></button></div>}
            </li>)}
          </ol>
          {!program.lifts.length && <p className={`${label} py-3`}>Belum ada gerakan untuk hari ini.</p>}
          <button type="button" onClick={() => onSheet({ type: 'plan-add', date })} className={`${ghost} mt-1 px-1 text-accent`}><Icon name="plus" size={17} /> Tambah Latihan</button>
          <button type="button" onClick={() => onSheet({ type: 'plan-treadmill', date })} aria-haspopup="dialog" className="mt-3 flex min-h-[67px] w-full items-center gap-3 rounded-lg border border-line bg-ink px-3 py-2 text-left hover:bg-raised">
            <Icon name="treadmill" size={19} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><span className="block text-sm font-bold">Target Treadmill</span><span className={`block ${label}`}>{treadmillTarget.minutes ? `${program.treadmill ? '' : 'Otomatis · '}${fmt(treadmillTarget.minutes)} menit · ${fmt(treadmillTarget.incline)}% · ${fmt(treadmillTarget.speed)} km/j` : 'Tidak dijadwalkan'}</span></span><Icon name="edit" size={16} className="shrink-0 text-muted" />
          </button>
        </> : <>
          <h3 className="mb-2 text-sm font-bold">Aktivitas Pemulihan</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Aktivitas pemulihan">
            {activities.map(a => <button type="button" key={a.id} aria-pressed={program.recovery.activity === a.id} onClick={() => { if (program.recovery.activity !== a.id) onChange(date, { ...program, recovery: { activity: a.id, minutes: a.minutes, note: '' } }) }} className={`flex min-h-[67px] min-w-0 items-center gap-2 rounded-lg border px-2.5 text-left text-sm font-semibold ${program.recovery.activity === a.id ? 'border-[#2B715A] bg-[#10271F] text-accent' : 'border-line bg-ink text-muted hover:bg-raised'}`}>
              <Icon name={a.icon} size={19} className="shrink-0" /> {a.name}
            </button>)}
          </div>
          <button type="button" onClick={() => onSheet({ type: 'plan-recovery', date })} aria-haspopup="dialog" className="mt-4 flex min-h-[67px] w-full items-center gap-3 rounded-lg border border-line bg-ink px-3 py-2 text-left hover:bg-raised">
            <Icon name="clock" size={19} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{program.recovery.activity === 'rest' ? 'Catatan Pemulihan' : 'Durasi & Catatan'}</span><span className={`block break-words ${label}`}>{recoveryText(program)}{program.recovery.note ? ` · ${program.recovery.note}` : ' · Belum ada catatan'}</span></span><Icon name="edit" size={16} className="shrink-0 text-muted" />
          </button>
        </>}
      </section>
      <ScienceAudit week={week} />
    </div>
    {overrides[dateKey(today)] !== undefined && !revisions[dayIndex(today)]?.length && <p className={label}>Pilihan satu kali dari jadwal lama masih berlaku untuk hari ini sampai hari tersebut diedit.</p>}
  </div>
}

function PlanForm({ sheet, program, logs, onSave }: { sheet: Exclude<PlanSheet, { type: 'plan-add'; date: Date }>; program: DayPlan; logs: Log[]; onSave: (next: DayPlan) => void }) {
  const lift = sheet.type === 'plan-lift' ? program.lifts[sheet.index] : undefined
  const [error, setError] = useState('')
  const target = program.treadmill ?? suggestedTreadmill(program.base, logs)
  const numberField = (name: string, title: string, value: number, min: number, max: number, step = 1) => <label className="block text-sm font-semibold">{title}<input type="number" className={`${field} mt-1.5`} name={name} min={min} max={max} step={step} defaultValue={value} required /></label>
  return <form className="space-y-4" onSubmit={e => {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    const value = (key: string) => Number(values.get(key))
    if (sheet.type === 'plan-name') {
      const title = String(values.get('title') ?? '').trim()
      if (!title) { setError('Masukkan nama split.'); return }
      onSave({ ...program, title })
    } else if (sheet.type === 'plan-lift' && lift) {
      onSave({ ...program, lifts: program.lifts.map((l, i) => i === sheet.index ? { ...l, sets: value('sets'), reps: value('reps'), rest: value('rest') } : l) })
    } else if (sheet.type === 'plan-treadmill') {
      onSave({ ...program, treadmill: { minutes: value('minutes'), incline: value('incline'), speed: value('speed') } })
    } else if (sheet.type === 'plan-recovery') {
      onSave({ ...program, recovery: { ...program.recovery, minutes: value('minutes'), note: String(values.get('note') ?? '').trim() } })
    }
  }}>
    {sheet.type === 'plan-name' && <label className="block text-sm font-semibold">Nama split<input type="text" name="title" className={`${field} mt-1.5`} maxLength={64} defaultValue={program.title} required /></label>}
    {lift && <div className="grid grid-cols-3 gap-2">{numberField('sets', 'Set', lift.sets, 1, 12)}{numberField('reps', 'Repetisi', lift.reps, 1, 50)}{numberField('rest', 'Jeda (dtk)', lift.rest, 15, 600)}</div>}
    {sheet.type === 'plan-treadmill' && <><p className={label}>Target manual dipakai saat memulai sesi. Nilai durasi 0 berarti tidak ada target treadmill.</p><div className="grid grid-cols-3 gap-2">{numberField('minutes', 'Durasi (mnt)', target.minutes, 0, 240)}{numberField('incline', 'Incline (%)', target.incline, 0, 40, .1)}{numberField('speed', 'Kecepatan (km/j)', target.speed, 0, 30, .1)}</div></>}
    {sheet.type === 'plan-recovery' && <>{program.recovery.activity !== 'rest' && numberField('minutes', 'Durasi (menit)', program.recovery.minutes, 1, 240)}<label className="block text-sm font-semibold">Catatan<textarea rows={3} maxLength={180} name="note" defaultValue={program.recovery.note} placeholder="Contoh: intensitas ringan" className={`${field} mt-1.5 py-2 font-normal`} /></label></>}
    {error && <p role="alert" className="text-sm text-[#F59E0B]">{error}</p>}
    <button type="submit" className={`${primary} w-full`}>Simpan Perubahan</button>
    {sheet.type === 'plan-treadmill' && program.treadmill && <button type="button" className={`${ghost} w-full`} onClick={() => onSave({ ...program, treadmill: null })}>Kembalikan ke Otomatis</button>}
    {sheet.type === 'plan-lift' && <button type="button" className={`${ghost} w-full`} onClick={() => onSave({ ...program, lifts: program.lifts.filter((_, i) => i !== sheet.index) })}>Hapus dari Jadwal</button>}
  </form>
}

type StrengthPoint = { id: string; date: string; time: number; score: number; kg: number; reps: number }
function strengthSeries(logs: Log[]) {
  const series = new Map<string, StrengthPoint[]>()
  for (const log of logs) {
    const best = new Map<string, StrengthPoint>()
    for (const work of log.work) for (const set of work.sets) {
      if (!set.done || set.kg <= 0 || set.reps <= 0) continue
      const score = estimate1RM(set)
      if (score > (best.get(work.name)?.score ?? 0)) best.set(work.name, { id: log.id, date: log.date, time: Date.parse(log.date), score, kg: set.kg, reps: set.reps })
    }
    for (const [name, point] of best) {
      const points = series.get(name)
      if (points) points.push(point)
      else series.set(name, [point])
    }
  }
  for (const points of series.values()) points.sort((a, b) => a.time - b.time)
  return series
}
function StrengthCard({ logs }: { logs: Log[] }) {
  const series = strengthSeries(logs)
  const names = [...series.keys()].sort((a, b) => a.localeCompare(b))
  const [chosen, setChosen] = useState('Barbell Bench Press')
  const [pointId, setPointId] = useState<string>()
  const name = series.has(chosen) ? chosen : names[0] ?? ''
  const points = series.get(name) ?? []
  const last = points[points.length - 1]
  const best = points.reduce<StrengthPoint | undefined>((record, point) => !record || point.score >= record.score ? point : record, undefined)
  const active = points.find(p => p.id === pointId) ?? last
  const index = active ? points.indexOf(active) : 0
  const change = points.length > 1 && last ? last.score - points[0].score : 0
  const delta = Math.round(change * 10) / 10
  const choosePoint = (next: number) => { if (points[next]) setPointId(points[next].id) }
  const first = points[0]
  const elapsed = first && last ? last.time - first.time : 0
  const peak = best?.score ?? 0
  const low = points.reduce((n, p) => Math.min(n, p.score), peak)
  const targetStep = Math.max((peak - low) / 3, peak * .02, .5)
  const magnitude = 10 ** Math.floor(Math.log10(targetStep))
  const step = ([1, 2, 2.5, 5, 10].find(n => n * magnitude >= targetStep) ?? 10) * magnitude
  const floor = Math.max(0, Math.floor((low - step * .25) / step) * step)
  const ceiling = floor + 4 * step
  const maxTime = first && last ? last.time : 0
  const x = (p: StrengthPoint) => elapsed ? 4 + 92 * (p.time - first.time) / elapsed : 50
  const y = (p: StrengthPoint) => Math.max(0, Math.min(100, 100 * (ceiling - p.score) / (ceiling - floor)))
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p)},${y(p)}`).join(' ')
  const ticks = first ? elapsed >= 4 * 86400000 ? [first.time, first.time + elapsed / 2, maxTime] : elapsed >= 86400000 ? [first.time, maxTime] : [first.time] : []
  return <section aria-labelledby="strength-title" className={`${panel} min-w-0 p-4 sm:p-5`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="strength-title" className="flex items-center gap-2 text-[17px] font-bold tracking-tight"><Icon name="progress" size={19} className="text-accent" /> Perkembangan 1RM</h2><p className={`${label} mt-1`}>Estimasi kekuatan maksimum per gerakan</p></div>
      <label className="relative block w-full max-w-[245px]">
        <span className="sr-only">Pilih gerakan</span>
        <select value={name} disabled={!names.length} onChange={e => { setChosen(e.currentTarget.value); setPointId(undefined) }} className="min-h-11 w-full appearance-none truncate rounded-lg border border-line bg-ink px-3 pr-9 text-sm font-semibold text-bright disabled:text-muted">
          {!names.length && <option value="">Belum ada gerakan</option>}{names.map(value => <option key={value}>{value}</option>)}
        </select>
        <Icon name="chevron" size={16} className="pointer-events-none absolute top-3.5 right-3 rotate-90 text-muted" />
      </label>
    </div>
    {!last || !best || !active ? <div className="mt-4 grid min-h-[240px] place-items-center rounded-lg border border-dashed border-line bg-ink px-4"><p className="max-w-[32ch] text-center text-sm text-muted">Catat set dengan beban untuk melihat perkembangan estimasi 1RM.</p></div> : <>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-t border-line pt-4">
        <div><p className={label}>Estimasi terbaru</p><p className="text-[32px] leading-tight font-extrabold tracking-[-0.055em] sm:text-[36px]">{decimal(last.score)} <span className="text-sm font-semibold tracking-normal text-muted">kg</span></p></div>
        <div className="flex flex-wrap items-center gap-2 pb-1">
          {points.length > 1 && <span className={`text-sm font-semibold ${delta > 0 ? 'text-accent' : 'text-muted'}`} aria-label={`${decimal(delta)} kg sejak sesi pertama`}>{delta > 0 ? '+' : ''}{decimal(delta)} kg</span>}
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#235442] bg-[#10271F] px-2 py-1 text-sm font-bold text-accent"><Icon name="trophy" size={16} /> PR {decimal(best.score)} kg</span>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-[2.8rem_minmax(0,1fr)] gap-x-2 sm:gap-x-3">
        <div aria-hidden="true" className="relative h-[160px] text-right text-xs text-muted sm:h-[174px]">{[4, 3, 2, 1, 0].map(n => <span key={n} className="absolute right-0 -translate-y-1/2" style={{ top: `${(4 - n) * 25}%` }}>{fmt(floor + n * step)}</span>)}</div>
        <div className="relative h-[160px] min-w-0 sm:h-[174px]" role="img" aria-label={`Grafik estimasi 1RM ${name}: ${points.length} sesi, terbaru ${decimal(last.score)} kg, rekor ${decimal(best.score)} kg.`}>
          {[0, 25, 50, 75, 100].map(mark => <span aria-hidden="true" key={mark} className="absolute inset-x-0 border-t border-dashed border-line" style={{ top: `${mark}%` }} />)}
          <span aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-[#235442]" style={{ top: `${y(best)}%` }} />
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible text-accent"><path d={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" /></svg>
          {points.filter(p => points.length <= 36 || p.id === best.id || p.id === active.id || p === last).map(p => <span aria-hidden="true" key={p.id} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent ${p.id === best.id ? 'size-3 bg-accent ring-4 ring-[#173C30]' : p.id === active.id ? 'size-3 bg-panel ring-4 ring-[#173C30]' : 'size-2 bg-panel'}`} style={{ left: `${x(p)}%`, top: `${y(p)}%` }} />)}
        </div>
        <div aria-hidden="true" className="pt-2 text-right text-xs text-muted">kg</div>
        <div aria-hidden="true" className={`flex gap-1 pt-2 text-xs text-muted ${ticks.length === 1 ? 'justify-center' : 'justify-between'}`}>{ticks.map(time => <span key={time}>{dateShort(new Date(time))}</span>)}</div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
        <div aria-live="polite" className="min-w-0 text-sm"><p className="font-semibold">{dateShort(new Date(active.date))} <span className="text-muted">·</span> {decimal(active.score)} kg{active.id === best.id && <span className="ml-1.5 text-accent">PR</span>}</p><p className={label}>Set terbaik: {fmt(active.kg)} kg × {active.reps} repetisi</p></div>
        {points.length > 1 && <div className="flex shrink-0 gap-1"><button type="button" onClick={() => choosePoint(index - 1)} disabled={index <= 0} aria-label="Titik sesi sebelumnya" className={`${secondary} size-11 px-0 disabled:text-muted`}><Icon name="chevron" size={17} className="rotate-180" /></button><button type="button" onClick={() => choosePoint(index + 1)} disabled={index >= points.length - 1} aria-label="Titik sesi berikutnya" className={`${secondary} size-11 px-0 disabled:text-muted`}><Icon name="chevron" size={17} /></button></div>}
      </div>
    </>}
    <details className="group mt-2 text-sm text-muted"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold [&::-webkit-details-marker]:hidden"><Icon name="info" size={16} /> Rumus Epley <Icon name="chevron" size={14} className="group-open:rotate-90" /></summary><p className="pb-1">Estimasi 1RM = beban × (1 + repetisi ÷ 30). Untuk set satu repetisi, grafik memakai beban aktual.</p></details>
  </section>
}

function SessionHistory({ logs, onToday }: { logs: Log[]; onToday: () => void }) {
  const [count, setCount] = useState(4)
  return <section aria-labelledby="progress-history-title" className={`${panel} min-w-0 p-4 sm:p-5`}>
    <div className="mb-4 flex items-start justify-between gap-2"><div><h2 id="progress-history-title" className="flex items-center gap-2 text-[17px] font-bold tracking-tight"><Icon name="list" size={19} className="text-accent" /> Riwayat Sesi</h2><p className={`${label} mt-1`}>Urutan terbaru · ketuk sesi untuk melihat set</p></div><span className="shrink-0 rounded-md border border-line bg-ink px-2 py-1 text-sm text-muted">{fmt(logs.length)} sesi</span></div>
    <div className="space-y-2">
      {logs.slice(0, count).map(log => <details key={log.id} className="group rounded-lg border border-line bg-ink">
        <summary className="flex min-h-[78px] cursor-pointer list-none items-center gap-2.5 rounded-lg px-3 py-2.5 hover:bg-raised/50 [&::-webkit-details-marker]:hidden">
          <span className="hidden size-9 shrink-0 place-items-center rounded-lg border border-line bg-raised text-muted min-[365px]:grid"><Icon name="lift" size={17} /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-bold break-words">{log.title ?? plans[log.plan].name}</span><span className={`${label} mt-0.5 block`}><time dateTime={log.date}>{dateShort(new Date(log.date))} {new Date(log.date).getFullYear()}</time> · {fmt(log.minutes)} mnt{isDemo(log) ? ' · Demo' : ''}</span>
            {log.reflection && <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"><span className={`rounded border px-1.5 py-0.5 font-semibold ${log.reflection.feeling === 'Pas' ? 'border-[#235442] bg-[#10271F] text-accent' : 'border-line bg-raised text-bright'}`}>{log.reflection.feeling}</span>{log.reflection.fatigue.length > 0 && <span className="text-muted">{log.reflection.fatigue.join(' · ')}</span>}</span>}
          </span>
          <span className="shrink-0 text-right text-sm font-bold">{fmt(volume(log.work))}<span className="block font-medium text-muted min-[410px]:ml-1 min-[410px]:inline">kg</span></span>
          <Icon name="chevron" size={16} className="shrink-0 text-muted group-open:rotate-90" />
        </summary>
        <div className="space-y-2.5 border-t border-line px-3 py-3">
          {log.work.some(w => w.sets.some(s => s.done)) ? <ul className="space-y-2.5">{log.work.map((w, wi) => {
            const sets = w.sets.flatMap((s, i) => s.done ? [{ ...s, i: i + 1 }] : [])
            return sets.length > 0 && <li key={`${w.name}-${wi}`}><p className="text-sm font-semibold">{w.name}</p><ol aria-label={`Set selesai ${w.name}`} className="mt-1 flex flex-wrap gap-1.5">{sets.map(s => <li key={s.i} className="rounded border border-line bg-panel px-1.5 py-0.5 text-sm text-muted"><span className="sr-only">Set {s.i}: </span>{fmt(s.kg)} kg × {s.reps}</li>)}</ol></li>
          })}</ul> : <p className={label}>Tidak ada set beban yang selesai.</p>}
          {log.treadmill && <p className={`${label} border-t border-line pt-2`}><strong className="text-bright">Treadmill</strong> · {fmt(log.treadmill.minutes)} menit · {fmt(log.treadmill.incline)}% · {fmt(log.treadmill.speed)} km/j</p>}
        </div>
      </details>)}
      {!logs.length && <div className="rounded-lg border border-dashed border-line bg-ink p-4"><p className={label}>Belum ada sesi latihan yang tersimpan.</p><button type="button" onClick={onToday} className={`${ghost} mt-1 px-0 text-accent`}>Buka Latihan <Icon name="arrow" size={16} /></button></div>}
    </div>
    {count < logs.length && <button type="button" onClick={() => setCount(n => n + 4)} className={`${ghost} mt-2 w-full text-accent`}>Tampilkan Lebih Banyak <Icon name="chevron" size={16} className="rotate-90" /></button>}
  </section>
}

function ProgressView({ logs, feedback, onExport, onImport, onDemo, onToday }: {
  logs: Log[]; feedback: string; onExport: () => void; onImport: () => void; onDemo: () => void; onToday: () => void
}) {
  const totalVolume = logs.reduce((total, log) => total + volume(log.work), 0)
  const cardio = logs.reduce((total, log) => total + (log.treadmill?.minutes ?? 0), 0)
  const ton = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(totalVolume / 1000)
  const kpis: { icon: IconName; name: string; value: string; unit: string }[] = [
    { icon: 'calendar', name: 'Total Sesi', value: fmt(logs.length), unit: 'sesi' },
    { icon: 'layers', name: 'Total Volume', value: ton, unit: 'ton' },
    { icon: 'treadmill', name: 'Total Cardio', value: fmt(cardio), unit: 'menit' },
  ]
  const actions: { icon: IconName; name: string; action: () => void; dialog?: boolean }[] = [
    { icon: 'download', name: 'Export JSON', action: onExport },
    { icon: 'upload', name: 'Import Backup', action: onImport, dialog: true },
    { icon: 'flask', name: 'Muat Data Demo', action: onDemo, dialog: true },
  ]
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div><h1 className="text-[28px] font-extrabold tracking-[-0.045em] sm:text-[34px]">Progres</h1><p className={`${label} mt-0.5`}>Pantau perkembangan kekuatan dan lihat kembali sesi latihanmu.</p></div>
      <div className="flex flex-wrap items-center gap-2">{logs.some(isDemo) && <span className="text-sm text-muted">Termasuk data demo</span>}<span className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-muted"><Icon name="calendar" size={16} /> Semua waktu</span></div>
    </div>
    <div className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Ringkasan progres">
      {kpis.map(k => <section key={k.name} className={`${panel} flex min-w-0 flex-col items-start gap-2 p-2.5 sm:flex-row sm:items-center sm:gap-3.5 sm:p-4`}>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#235442] bg-[#10271F] text-accent sm:size-10"><Icon name={k.icon} size={18} /></span>
        <div className="min-w-0"><h2 className="text-sm leading-tight font-medium text-muted">{k.name}</h2><p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[clamp(1.125rem,5.5vw,1.875rem)] leading-none font-extrabold tracking-[-0.05em] break-all">{k.value} <span className="text-sm font-semibold tracking-normal text-muted">{k.unit}</span></p></div>
      </section>)}
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-[1.35fr_1fr]"><StrengthCard logs={logs} /><SessionHistory logs={logs} onToday={onToday} /></div>
    <footer className={`${panel} flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5`}>
      <div className="flex items-start gap-2.5"><Icon name="database" size={18} className="mt-0.5 shrink-0 text-muted" /><div><h2 className="text-sm font-bold">Kelola Data</h2><p className={`${label} mt-0.5`}>Cadangan riwayat sesi · disimpan di perangkat ini</p></div></div>
      <div className="flex flex-wrap gap-1.5">{actions.map(a => <button type="button" key={a.name} aria-haspopup={a.dialog ? 'dialog' : undefined} onClick={a.action} className={secondary}><Icon name={a.icon} size={16} className="text-accent" /> {a.name}</button>)}</div>
      {feedback && <p role="status" className="w-full border-t border-line pt-2 text-sm text-muted">{feedback}</p>}
    </footer>
  </div>
}

function BackupForm({ logs, onImport }: { logs: Log[]; onImport: (incoming: Log[]) => void }) {
  const [pending, setPending] = useState<{ name: string; sessions: Log[] }>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const preview = pending ? mergeSessions(logs, pending.sessions) : null
  async function read(file?: File) {
    if (!file) return
    setPending(undefined); setError(''); setReading(true)
    try {
      if (file.size > maxBackupBytes) throw new Error('Ukuran file maksimal 5 MB.')
      setPending({ name: file.name, sessions: decodeBackup(await file.text(), plans.length) })
    } catch (e) { setError(e instanceof Error ? e.message : 'Cadangan tidak bisa dibaca.') }
    finally { setReading(false) }
  }
  return <div className="space-y-3">
    <p className={label}>Pilih JSON hasil ekspor GymPulse. Sesi baru ditambahkan tanpa mengganti sesi yang sudah tersimpan.</p>
    <input id="progress-backup" type="file" accept=".json,application/json" disabled={reading} className="peer sr-only" onChange={e => { void read(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} />
    <label htmlFor="progress-backup" className={`${secondary} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent`}><Icon name="upload" size={17} className="text-accent" /> Pilih File JSON</label>
    {reading && <p role="status" className={label}>Memeriksa file cadangan…</p>}
    {pending && preview && <div className="rounded-lg border border-line bg-ink px-3 py-2.5 text-sm"><p className="font-bold break-words">{pending.name}</p><p className={`${label} mt-1`}>{fmt(preview.added)} sesi baru · {fmt(preview.duplicates)} duplikat dilewati</p></div>}
    {error && <p role="alert" className="text-sm text-[#F59E0B]">{error}</p>}
    <button type="button" disabled={!preview?.added || reading} onClick={() => {
      if (!pending) return
      try { onImport(pending.sessions) } catch { setError('Impor belum tersimpan. Periksa ruang penyimpanan browser lalu coba lagi.') }
    }} className={`${primary} w-full disabled:bg-raised disabled:text-muted`}>Impor Sesi</button>
  </div>
}

function DemoForm({ hasDemo, onApply }: { hasDemo: boolean; onApply: (remove: boolean) => void }) {
  const [error, setError] = useState('')
  const apply = (remove: boolean) => {
    try { onApply(remove) } catch { setError('Perubahan belum tersimpan. Periksa ruang penyimpanan browser lalu coba lagi.') }
  }
  return <div className="space-y-3">
    <p className={label}>{hasDemo ? 'Muat ulang sesi demo dengan tanggal relatif terbaru. Hanya entri demo yang diganti.' : 'Tambahkan contoh riwayat lengkap dengan set, cardio, dan refleksi untuk mencoba tampilan Progres.'} Sesi yang kamu catat tetap utuh.</p>
    {error && <p role="alert" className="text-sm text-[#F59E0B]">{error}</p>}
    <button type="button" className={`${primary} w-full`} onClick={() => apply(false)}>Muat Data Demo</button>
    {hasDemo && <button type="button" className={`${ghost} w-full`} onClick={() => apply(true)}>Hapus Hanya Data Demo</button>}
  </div>
}

function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => { closeButton.current?.focus() }, [title])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return <div role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={e => { if (e.target === e.currentTarget) onClose() }} className="fixed inset-0 z-50 flex items-end justify-center bg-black/75">
    <div className="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-line bg-panel p-0 text-bright shadow-2xl">
      <div className="p-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-1 h-1 w-9 rounded-full bg-line" />
        <div className="mb-3 flex items-center justify-between gap-3"><h2 id="sheet-title" className="text-xl font-bold tracking-tight">{title}</h2><button ref={closeButton} type="button" onClick={onClose} aria-label="Tutup" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-bright"><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  </div>
}
type InstallEvent = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> }
type SheetState = PlanSheet | { type: 'install' | 'history' | 'guide' | 'discard' | 'body' | 'skip' | 'finish' | 'import-backup' | 'demo' | 'account' | 'today-add' | 'start-choice' } | { type: 'log'; log: Log } | { type: 'menu' | 'science'; index: number } | { type: 'picker'; swap?: number }

export default function App() {
  const [tab, setTab] = useState(0)
  const [logs, setLogs] = useState(loadSessionHistory)
  const [draft, setDraft] = useState(() => load<Draft | null>('gympulse-draft-v1', () => null))
  const [focusMode, setFocusMode] = useState(false)
  const [skips, setSkips] = useState(() => load<Skips>('gympulse-skips-v1', () => ({})))
  const [overrides] = useState(() => load<ScheduleOverrides>('gympulse-schedule-v1', () => ({})))
  const [revisions, setRevisions] = useState(() => load<PlanRevisions>('gympulse-week-v1', () => ({})))
  const [dayOverrides, setDayOverrides] = useState(() => load<Record<string, DayPlan>>('gympulse-today-overrides-v1', () => ({})))
  const [body, setBody] = useState(() => load(bodyKey, () => defaultBody))
  const [today, setToday] = useState(day)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const [install, setInstall] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches)
  const [photo, setPhoto] = useState(true)
  const [now, setNow] = useState(Date.now())
  const [feedback, setFeedback] = useState('')
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [showOnboarding, setShowOnboarding] = useState(false)
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    try {
      localStorage.setItem(logsKey, JSON.stringify(logs))
      localStorage.setItem('gympulse-draft-v1', JSON.stringify(draft))
      localStorage.setItem('gympulse-week-v1', JSON.stringify(revisions))
      localStorage.setItem('gympulse-today-overrides-v1', JSON.stringify(dayOverrides))
      localStorage.setItem('gympulse-skips-v1', JSON.stringify(skips))
    } catch { /* app still works for this session */ }
  }, [logs, draft, revisions, dayOverrides, skips])
  useEffect(() => {
    const refresh = () => setToday(previous => dateKey(previous) === dateKey(day()) ? previous : day())
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    const capture = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent) }
    const complete = () => { setInstalled(true); setInstall(null) }
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', complete)
    if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {})
    return () => { window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', complete) }
  }, [])
  useEffect(() => {
    if (!draft) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [Boolean(draft)])
  useEffect(() => {
    if (!supabase) return
    let active = true
    let lastHydratedId: string | null = null

    async function hydrateCloud(user: User) {
      if (lastHydratedId === user.id) return
      lastHydratedId = user.id
      setSyncing(true)
      try {
        const [profileRes, plansRes, logsRes, weightRes] = await Promise.allSettled([
          fetchUserProfile(user.id),
          fetchWorkoutPlans(user.id),
          fetchWorkoutSessions(user.id),
          fetchLatestWeightEntry(user.id),
        ])
        if (!active) return

        const profile = profileRes.status === 'fulfilled' ? profileRes.value : null
        const cloudPlans = plansRes.status === 'fulfilled' ? plansRes.value : {}
        const cloudLogs = logsRes.status === 'fulfilled' ? logsRes.value : []
        const cloudWeight = weightRes.status === 'fulfilled' ? weightRes.value : null

        const hasPlans = Object.keys(cloudPlans).length > 0
        if (hasPlans) {
          const since = dateStart(new Date())
          const nextRev: PlanRevisions = {}
          for (const [k, prog] of Object.entries(cloudPlans)) {
            if (prog) nextRev[Number(k)] = [{ since, program: prog as DayPlan }]
          }
          setRevisions(nextRev)
        }

        const localOnboarded = localStorage.getItem(`gympulse-onboarded-${user.id}`) === '1'
        if (!profile?.onboarding_completed && !hasPlans && !localOnboarded) {
          setShowOnboarding(true)
        }

        if (cloudLogs.length > 0) {
          setLogs(current => {
            const personalLocal = current.filter(l => !isDemo(l))
            const merged = mergeSessions(cloudLogs, personalLocal)
            return merged.logs
          })
        }

        if (cloudWeight) {
          setBody(cloudWeight)
          localStorage.setItem(bodyKey, JSON.stringify(cloudWeight))
        }

        const anyFailed = [profileRes, plansRes, logsRes, weightRes].some(r => r.status === 'rejected')
        if (anyFailed) {
          setFeedback('Sebagian data cloud tertunda, data lokal tetap aman.')
        }
      } catch {
        if (active) setFeedback('Sinkronisasi cloud tertunda, data lokal tetap aman.')
      } finally {
        if (active) setSyncing(false)
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null
      setAuthUser(user)
      if (user) {
        void hydrateCloud(user)
      } else {
        lastHydratedId = null
      }
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])
  const sorted = [...logs].sort((a, b) => b.date.localeCompare(a.date))
  const week = weekdays.map((_, i) => revisions[i]?.[0]?.program ?? defaultProgram(i))
  const program = programForDate(today, revisions, overrides, dayOverrides)
  const chosen = program.mode === 'train' ? program.base : null
  const todayKey = dateKey(today)
  const isOverriddenToday = Boolean(dayOverrides[todayKey])
  const skipped = chosen !== null && skips[todayKey]?.plan === chosen ? skips[todayKey] : undefined
  const completed = sorted.some(log => log.plan === chosen && dateKey(new Date(log.date)) === todayKey)
  const trackingDates = [...sorted.map(log => dateKey(new Date(log.date))), ...Object.keys(skips)]
  const missed: Missed[] = Array.from({ length: 7 }, (_, i) => day(i + 1)).flatMap(date => {
    const key = dateKey(date)
    const earlier = programForDate(date, revisions, overrides)
    const previous = earlier.mode === 'train' ? earlier.base : null
    const wasSkipped = previous !== null && skips[key]?.plan === previous ? skips[key] : undefined
    const tracking = trackingDates.some(dateId => {
      const [year, month, dateOfMonth] = dateId.split('-').map(Number)
      return new Date(year, month, dateOfMonth).getTime() <= date.getTime()
    })
    return previous === null || (!tracking && !wasSkipped) || sorted.some(log => log.plan === previous && dateKey(new Date(log.date)) === key) ? [] : [{ date, title: earlier.title, reason: wasSkipped?.reason }]
  })
  const heroPlan = draft || chosen !== null
  const heroTitle = draft ? draft.title ?? splitTitle(draft.plan) : program.title
  const target = draft ? draft.target ?? suggestedTreadmill(draft.plan, sorted) : program.treadmill ?? suggestedTreadmill(program.base, sorted)
  const estimate = draft ? draft.estimate ?? plans[draft.plan].minutes : estimateWorkout(program, target)
  const elapsed = draft ? Math.max(0, Math.floor((now - draft.start) / 1000)) : 0
  const done = draft?.work.reduce((s, e) => s + e.sets.filter(x => x.done).length, 0) ?? 0
  const all = draft?.work.reduce((s, e) => s + e.sets.length, 0) ?? 0
  const restLeft = Math.max(0, Math.ceil(((draft?.restUntil ?? 0) - now) / 1000))
  function navigate(next: number) {
    if (next === tab) return
    setTab(next); setFeedback('')
    window.scrollTo(0, 0)
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
  }
  function start() {
    if (draft) {
      setNow(Date.now())
      setTab(1); setFeedback(''); setFocusMode(true)
      window.scrollTo(0, 0)
      return
    }
    if (chosen === null || skipped) return
    setSheet({ type: 'start-choice' })
  }
  function beginScheduledSession(planIdx?: number) {
    const time = Date.now()
    setNow(time)
    if (planIdx !== undefined) {
      const p = plans[planIdx]
      const t = suggestedTreadmill(planIdx, sorted)
      setDraft({
        plan: planIdx,
        title: `${p.name} (Khusus Hari Ini)`,
        estimate: p.minutes,
        start: time,
        work: p.exercises.map(ex => prefill(ex, sorted)),
        target: t,
      })
    } else if (chosen !== null) {
      setDraft({
        plan: chosen,
        title: program.title,
        estimate,
        start: time,
        work: program.lifts.flatMap(lift => { const exercise = exerciseInfo(lift.name); return exercise ? [prefill(exercise, sorted, lift)] : [] }),
        target,
      })
    }
    setSheet(null); setTab(1); setFeedback(''); setFocusMode(true)
    window.scrollTo(0, 0)
  }
  function beginCustomTodaySession() {
    const time = Date.now()
    setNow(time)
    setDraft({
      plan: chosen ?? 0,
      title: 'Sesi Custom Hari Ini',
      estimate: 45,
      start: time,
      work: [],
      target,
    })
    setTab(1); setFeedback(''); setFocusMode(true)
    setSheet({ type: 'picker' })
    window.scrollTo(0, 0)
  }
  function leaveWorkout() {
    setFocusMode(false); setTab(1)
    window.scrollTo(0, 0)
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
  }
  function checkSet(e: number, i: number) {
    const time = Date.now()
    const source = `${e}:${i}`
    setNow(time)
    setDraft(current => {
      const exercise = current?.work[e]; const set = exercise?.sets[i]
      if (!current || !exercise || !set?.reps) return current
      const work = current.work.map((w, wi) => wi === e ? { ...w, sets: w.sets.map((s, si) => si === i ? { ...s, done: !s.done } : s) } : w)
      if (!set.done) return { ...current, work, restUntil: time + 1000 * (exercise.rest ?? exerciseInfo(exercise.name)?.rest ?? 120), restSource: source }
      return current.restSource === source ? { ...current, work, restUntil: 0, restSource: undefined } : { ...current, work }
    })
  }
  function adjustRest(seconds: number | null) {
    const time = Date.now()
    setNow(time)
    setDraft(current => current && { ...current, restUntil: seconds === null ? 0 : Math.max(time, (current.restUntil ?? time) + seconds * 1000) })
  }
  function updateSet(e: number, i: number, change: Partial<Set>) {
    setDraft(current => current && { ...current, work: current.work.map((w, wi) => wi === e ? { ...w, sets: w.sets.map((s, si) => si === i ? { ...s, ...change } : s) } : w) })
  }
  function finish(reflection: Reflection) {
    const treadmill = draft?.treadmill?.minutes ? draft.treadmill : undefined
    if (!draft || (!done && !treadmill)) return
    const end = new Date()
    const newLog: Log = { id: String(end.getTime()), plan: draft.plan, title: draft.title, date: end.toISOString(), minutes: Math.max(1, Math.round((end.getTime() - draft.start) / 60000)), work: draft.work, treadmill, reflection }
    setLogs(current => [newLog, ...current])
    if (authUser) {
      void upsertWorkoutSession(authUser.id, newLog).catch(() => {})
    }
    setDraft(null); setSheet(null); leaveWorkout(); setFeedback(authUser ? 'Sesi latihan tersimpan & tersinkron ke akun.' : 'Sesi latihan tersimpan di perangkat ini.')
  }
  function chooseExercise(exercise: Exercise, index?: number) {
    setDraft(current => {
      if (!current || current.work.some(w => w.name === exercise.name) || (index !== undefined && current.work[index]?.sets.some(s => s.done))) return current
      const entry = prefill(exercise, sorted)
      return { ...current, work: index === undefined ? [...current.work, entry] : current.work.map((w, i) => i === index ? entry : w) }
    })
    setSheet(null)
  }
  function skipToday(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (chosen === null || draft || completed) return
    const reason = new FormData(e.currentTarget).get('reason')
    if (!skipReasons.some(r => r === reason)) return
    setSkips(current => ({ ...current, [todayKey]: { plan: chosen, reason: reason as SkipReason } }))
    setSheet(null); setFeedback('Sesi hari ini ditandai dilewati. Jadwal berikutnya tetap sama.')
  }
  function editProgram(date: Date, next: DayPlan) {
    const index = dayIndex(date)
    const since = dateStart(today)
    setRevisions(current => ({ ...current, [index]: [{ since, program: next }, ...(current[index] ?? []).filter(r => r.since < since)] }))
    if (authUser) {
      void saveSingleWorkoutPlan(authUser.id, index, next as SyncedDayPlan).catch(() => {})
    }
  }
  async function handleCompleteOnboarding(templateId: SplitTemplateId, weekPlans: Record<number, SyncedDayPlan>) {
    const since = dateStart(today)
    const nextRev: PlanRevisions = {}
    for (const [k, prog] of Object.entries(weekPlans)) {
      nextRev[Number(k)] = [{ since, program: prog as DayPlan }]
    }
    setRevisions(nextRev)
    setShowOnboarding(false)
    setTab(0)
    setFeedback('Jadwal latihanmu berhasil diatur!')

    if (authUser) {
      try { localStorage.setItem(`gympulse-onboarded-${authUser.id}`, '1') } catch { /* ignore */ }
      try {
        await Promise.all([
          saveAllWorkoutPlans(authUser.id, weekPlans),
          upsertUserProfile(authUser.id, {
            selected_split_template: templateId,
            onboarding_completed: true,
          }),
        ])
        setFeedback('Jadwal latihan tersimpan & tersinkron ke akun Google-mu!')
      } catch {
        setFeedback('Jadwal tersimpan di perangkat ini (gagal sinkron ke cloud).')
      }
    }
  }
  async function handleGoogleLogin() {
    setAuthError('')
    setAuthBusy(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuka login Google.'
      setAuthError(msg)
      setFeedback(msg)
      setAuthBusy(false)
    }
  }
  async function handleGoogleLogout() {
    try {
      await signOutAccount()
      setAuthUser(null)
      setSheet(null)
      setFeedback('Berhasil keluar dari akun.')
    } catch {
      setFeedback('Gagal keluar dari akun.')
    }
  }
  function exportHistory() {
    try {
      const url = URL.createObjectURL(new Blob([encodeBackup(sorted)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `gympulse-riwayat-${new Date().toISOString().slice(0, 10)}.json`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setFeedback('File JSON riwayat sesi siap diunduh.')
    } catch { setFeedback('File cadangan tidak bisa dibuat di browser ini.') }
  }
  function saveHistory(next: Log[], message: string) {
    localStorage.setItem(logsKey, JSON.stringify(next))
    setLogs(next); setSheet(null); setFeedback(message)
  }
  function importHistory(incoming: Log[]) {
    const result = mergeSessions(logs, incoming)
    saveHistory(result.logs, `${fmt(result.added)} sesi diimpor. ${fmt(result.duplicates)} duplikat dilewati.`)
  }
  function applyDemo(remove: boolean) {
    const personal = logs.filter(log => !isDemo(log))
    saveHistory(remove ? personal : [...personal, ...seed()], remove ? 'Data demo dihapus. Sesi pribadimu tetap tersimpan.' : 'Data demo dimuat. Sesi pribadimu tetap tersimpan.')
  }
  async function installApp() {
    if (!install) { setSheet({ type: 'install' }); return }
    try {
      await install.prompt()
      const choice = await install.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
    } catch { setSheet({ type: 'install' }) }
    setInstall(null)
  }
  const exerciseInSheet = draft && (sheet?.type === 'menu' || sheet?.type === 'science') ? draft.work[sheet.index] : undefined
  const planInSheet = sheet && 'date' in sheet ? week[dayIndex(sheet.date)] : undefined
  const sheetTitle = sheet?.type === 'start-choice' ? 'Mulai Latihan Hari Ini' : sheet?.type === 'today-add' ? 'Tambah Khusus Hari Ini' : sheet?.type === 'account' ? 'Akun & Sinkronisasi' : sheet?.type === 'import-backup' ? 'Import Backup' : sheet?.type === 'demo' ? 'Muat Data Demo' : sheet?.type === 'plan-name' ? 'Edit Nama Split' : sheet?.type === 'plan-treadmill' ? 'Target Treadmill' : sheet?.type === 'plan-recovery' ? 'Rencana Pemulihan' : sheet?.type === 'plan-add' ? 'Tambah Latihan' : sheet?.type === 'plan-lift' ? planInSheet?.lifts[sheet.index]?.name ?? 'Edit Latihan' : sheet?.type === 'log' ? sheet.log.title ?? plans[sheet.log.plan].name : sheet?.type === 'picker' ? (sheet.swap === undefined ? 'Tambah Latihan' : 'Tukar Latihan') : sheet?.type === 'menu' ? (exerciseInSheet?.name ?? 'Opsi Latihan') : sheet?.type === 'science' ? 'Catatan Sains' : sheet?.type === 'finish' ? 'Selesaikan Sesi' : sheet?.type === 'skip' ? 'Lewati Hari Ini' : sheet?.type === 'install' ? 'Instal GymPulse' : sheet?.type === 'history' ? 'Riwayat Latihan' : sheet?.type === 'discard' ? 'Batalkan sesi ini?' : sheet?.type === 'body' ? 'Catat Berat' : 'Panduan Hipertrofi'
  return <>
    {showOnboarding && <SplitOnboarding userName={authUser?.user_metadata?.full_name || authUser?.email} onComplete={handleCompleteOnboarding} onSkip={() => setShowOnboarding(false)} />}
    {focusMode && draft ? <WorkoutView draft={draft} elapsed={elapsed} restLeft={restLeft} done={done} all={all} target={target}
      onExit={leaveWorkout} onFinish={() => setSheet({ type: 'finish' })} onAdjust={adjustRest} onSet={updateSet} onCheck={checkSet}
      onAddSet={wi => setDraft(current => current && { ...current, work: current.work.map((w, i) => i !== wi ? w : { ...w, sets: [...w.sets, { ...w.sets[w.sets.length - 1], done: false }] }) })}
      onMenu={index => setSheet({ type: 'menu', index })} onAdd={() => setSheet({ type: 'picker' })}
      onTreadmill={change => setDraft(current => current && { ...current, treadmill: { ...target, minutes: 0, ...current.treadmill, ...change } })} /> : <>
    <header className="sticky top-0 z-20 border-b border-line bg-ink">
      <div className="mx-auto flex h-[68px] max-w-[1152px] items-center justify-between gap-3 px-4 sm:px-7">
        <div className="flex items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-accent text-ink"><Icon name="pulse" size={23} /></span><span className="text-xl font-extrabold tracking-[-0.055em]">Gym<span className="text-accent">Pulse</span></span></div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setAuthError(''); setSheet({ type: 'account' }) }} type="button" className={`${secondary} whitespace-nowrap`}>
            <Icon name="database" size={16} className={authUser ? 'text-accent' : 'text-muted'} />
            <span className="max-w-[110px] truncate">{syncing ? 'Sinkron...' : authUser ? (authUser.user_metadata?.full_name?.split(' ')[0] || 'Akun') : 'Login Google'}</span>
          </button>
          <button onClick={installApp} type="button" className={`${secondary} whitespace-nowrap`}><Icon name={installed ? 'check' : 'download'} size={17} className="text-accent" /> <span className="hidden sm:inline">{installed ? 'Terpasang' : 'Instal Aplikasi'}</span></button>
        </div>
      </div>
    </header>

    <main ref={main} tabIndex={-1} className="mx-auto max-w-[1152px] px-4 pt-6 pb-[115px] outline-none sm:px-7 sm:pt-7">
      {tab === 0 && <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div><h1 className="text-[28px] font-extrabold tracking-[-0.045em] sm:text-[34px]">Dashboard</h1><p className={`${label} mt-0.5`}>Pantau latihanmu, bangun progres yang terukur.</p></div>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-muted"><Icon name="calendar" size={16} /> {dayLabel(today, true)}</div>
        </div>
        {feedback && <p role="status" className={`${panel} px-4 py-3 text-sm text-accent`}>{feedback}</p>}
        <section className={`${panel} relative isolate overflow-hidden bg-[#151518]`}>
          {photo ? <img src="/gym-hero.webp" alt="" onError={() => setPhoto(false)} className="absolute inset-0 -z-20 h-full w-full object-cover object-center" /> : <Icon name="lift" size={205} className="absolute right-0 -z-20 text-line" />}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#121215_0%,#121215_24%,#121215e8_45%,#12121558_100%)] sm:bg-[linear-gradient(90deg,#121215_0%,#121215_20%,#121215b8_49%,#12121518_100%)]" />
          <div className="flex min-h-[215px] flex-col items-start justify-center px-5 py-5 sm:px-7 sm:py-6">
            <div className="mb-2.5 flex items-center gap-2 text-sm font-bold tracking-[0.12em] text-accent uppercase"><span className="size-1.5 rounded-full bg-accent" /> {draft ? 'Sesi berlangsung' : skipped ? 'Sesi dilewati' : 'Jadwal Hari Ini'}</div>
            <h2 className="text-[31px] leading-tight font-extrabold tracking-[-0.055em] break-words sm:text-[42px]">{heroPlan ? heroTitle : 'Hari Istirahat'}</h2>
            {heroPlan ? <>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#D4D4D8]"><span className="inline-flex items-center gap-1.5"><Icon name="clock" size={17} /> ±{estimate} menit</span><span className="inline-flex items-center gap-1.5"><Icon name="lift" size={17} /> {draft?.work.length ?? program.lifts.length} gerakan</span></div>
              {skipped && !draft ? <button type="button" onClick={() => navigate(1)} className={`${secondary} mt-5`}>Lihat Sesi Hari Ini <Icon name="arrow" size={17} /></button> : <button type="button" onClick={start} className={`${primary} mt-5`}><Icon name="play" size={16} /> {draft ? 'Lanjutkan Latihan' : 'Mulai Latihan'} <Icon name="arrow" size={17} className="ml-2" /></button>}
            </> : <div className="mt-4 min-w-0 border-l-2 border-accent pl-3"><p className="text-sm text-[#D4D4D8]">Rencana pemulihan</p><p className="mt-1 font-semibold">{recoveryText(program)}</p>{program.recovery.note && <p className="mt-1 text-sm break-words text-[#D4D4D8]">{program.recovery.note}</p>}</div>}
          </div>
        </section>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr]">
          <BodyCard body={body} onRecord={() => { setFeedback(''); setSheet({ type: 'body' }) }} />
          <WeekStrip today={today} logs={sorted} overrides={overrides} revisions={revisions} skips={skips} />
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <Chart logs={sorted} />
          <Activity logs={sorted} onSelect={log => setSheet({ type: 'log', log })} onAll={() => setSheet({ type: 'history' })} />
        </div>
      </div>}

      {tab === 1 && <TodayView today={today} program={program} draft={draft} skipped={skipped} missed={missed} target={target} feedback={feedback} completed={completed} isOverriddenToday={isOverriddenToday} onStart={start} onSkip={() => { setFeedback(''); setSheet({ type: 'skip' }) }} onPlan={() => navigate(2)} onRestore={() => { setSkips(current => Object.fromEntries(Object.entries(current).filter(([key]) => key !== todayKey))); setFeedback('Jadwal hari ini dipulihkan.') }} onAddTodayLift={() => setSheet({ type: 'today-add' })} onRemoveTodayLift={idx => {
        const nextLifts = program.lifts.filter((_, i) => i !== idx)
        setDayOverrides(current => ({ ...current, [todayKey]: { ...program, lifts: nextLifts } }))
      }} onResetToday={() => {
        setDayOverrides(current => Object.fromEntries(Object.entries(current).filter(([k]) => k !== todayKey)))
        setFeedback('Menu hari ini dikembalikan ke jadwal mingguan normal.')
      }} />}

      {tab === 2 && <PlanView today={today} week={week} overrides={overrides} revisions={revisions} logs={sorted} onChange={editProgram} onSheet={setSheet} onGuide={() => setSheet({ type: 'guide' })} />}

      {tab === 3 && <ProgressView logs={sorted} feedback={feedback} onExport={exportHistory} onImport={() => setSheet({ type: 'import-backup' })} onDemo={() => setSheet({ type: 'demo' })} onToday={() => navigate(1)} />}
    </main>

    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-[#101012] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-[650px] grid-cols-4 gap-0.5 px-2 sm:px-4">{tabs.map((t, i) => <button type="button" key={t.name} onClick={() => navigate(i)} aria-current={tab === i ? 'page' : undefined} className={`relative flex min-h-[65px] flex-col items-center justify-center gap-1.5 rounded-b-lg px-0.5 text-sm font-semibold hover:bg-raised ${tab === i ? 'text-accent' : 'text-muted'}`}>
        {tab === i && <span className="absolute inset-x-[30%] top-0 h-0.5 rounded-b bg-accent" />}<Icon name={t.icon} size={20} />{t.name}
      </button>)}</div>
    </nav>
    </>}

    {sheet && <Sheet title={sheetTitle} onClose={() => setSheet(null)}>
      {sheet.type === 'import-backup' && <BackupForm logs={logs} onImport={importHistory} />}
      {sheet.type === 'demo' && <DemoForm hasDemo={logs.some(isDemo)} onApply={applyDemo} />}
      {sheet.type === 'start-choice' && <div className="space-y-4">
        <p className={label}>Pilih mau langsung pakai jadwal hari ini atau bikin sesi baru khusus hari ini saja (jadwal minggu depan tetap aman).</p>
        <div className="space-y-2.5">
          <button type="button" onClick={() => beginScheduledSession()} className={`${primary} w-full justify-between px-4`}>
            <span className="truncate">Pakai Jadwal: {program.title}</span>
            <span className="text-xs opacity-80 shrink-0">{program.lifts.length} gerakan</span>
          </button>
          <button type="button" onClick={beginCustomTodaySession} className={`${secondary} w-full justify-between px-4 border-[#235442] text-accent`}>
            <span>Bikin Menu Baru Khusus Hari Ini</span>
            <Icon name="plus" size={16} />
          </button>
        </div>
        <div className="pt-2 border-t border-line space-y-2">
          <p className="text-xs font-semibold text-muted">Atau ganti ke split lain khusus hari ini:</p>
          <div className="flex flex-wrap gap-1.5">
            {plans.map((p, idx) => (
              <button key={p.name} type="button" onClick={() => beginScheduledSession(idx)} className="rounded-lg border border-line bg-raised px-3 py-2 text-xs font-semibold text-bright hover:border-accent">
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </div>}
      {sheet.type === 'today-add' && <ExercisePicker work={program.lifts.map(lift => ({ name: lift.name, muscle: '', sets: [] }))} onChoose={exercise => {
        setDayOverrides(current => ({
          ...current,
          [todayKey]: {
            ...program,
            mode: 'train',
            lifts: [...program.lifts, { name: exercise.name, sets: exercise.sets ?? 3, reps: exercise.reps, rest: exercise.rest }],
          },
        }))
        setSheet(null)
        setFeedback(`${exercise.name} ditambahkan khusus untuk hari ini.`)
      }} />}
      {sheet.type === 'plan-add' && planInSheet && <ExercisePicker work={planInSheet.lifts.map(lift => ({ name: lift.name, muscle: '', sets: [] }))} onChoose={exercise => { editProgram(sheet.date, { ...planInSheet, lifts: [...planInSheet.lifts, { name: exercise.name, sets: 3, reps: exercise.reps, rest: exercise.rest }] }); setSheet(null) }} />}
      {(sheet.type === 'plan-name' || sheet.type === 'plan-lift' || sheet.type === 'plan-treadmill' || sheet.type === 'plan-recovery') && planInSheet && <PlanForm sheet={sheet} program={planInSheet} logs={sorted} onSave={next => { editProgram(sheet.date, next); setSheet(null) }} />}
      {sheet.type === 'skip' && <form onSubmit={skipToday} className="space-y-3">
        <p className={label}>Pilih alasannya. Jadwal berikutnya tidak berubah dan pilihan ini bisa dibatalkan hari ini.</p>
        <fieldset className="grid gap-2"><legend className="sr-only">Alasan melewati sesi</legend>{skipReasons.map(reason => <label key={reason} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 text-sm has-checked:border-accent"><input type="radio" className="size-4 accent-accent" name="reason" value={reason} required />{reason}</label>)}</fieldset>
        <button type="submit" className={`${primary} w-full`}>Lewati Sesi</button>
      </form>}
      {sheet.type === 'finish' && draft && <FinishForm setCount={done} minutes={draft.treadmill?.minutes ?? 0} work={draft.work} splitName={plans[draft.plan]?.name ?? 'Latihan'} onSave={finish} onDiscard={() => setSheet({ type: 'discard' })} />}
      {sheet.type === 'menu' && exerciseInSheet && <div className="grid gap-2">
        <button type="button" disabled={exerciseInSheet.sets.some(s => s.done)} onClick={() => setSheet({ type: 'picker', swap: sheet.index })} className={`${secondary} justify-start disabled:text-muted`}><Icon name="swap" size={17} /> Tukar Latihan</button>
        {exerciseInSheet.sets.some(s => s.done) && <p className={label}>Gerakan dengan set selesai tidak bisa ditukar.</p>}
        <button type="button" className={`${secondary} justify-start`} onClick={() => setSheet({ type: 'science', index: sheet.index })}><Icon name="info" size={17} /> Catatan Sains</button>
      </div>}
      {sheet.type === 'science' && exerciseInSheet && <div className="space-y-3">
        <h3 className="font-bold">{exerciseInSheet.name}</h3>
        <p className={label}>{exerciseInfo(exerciseInSheet.name)?.target ?? exerciseInSheet.muscle} · {exerciseInfo(exerciseInSheet.name)?.pattern ?? 'Latihan resistensi'}</p>
        <p className="text-sm leading-relaxed">{exerciseInfo(exerciseInSheet.name)?.note ?? 'Gunakan teknik yang konsisten dan rentang gerak yang nyaman.'}</p>
        <p className={label}>Istirahat awal: {exerciseInSheet.rest ?? exerciseInfo(exerciseInSheet.name)?.rest ?? 120} detik. Tambah waktu jika belum siap untuk set berikutnya.</p>
        <button type="button" className={secondary} onClick={() => setSheet({ type: 'menu', index: sheet.index })}><Icon name="back" size={16} /> Kembali ke opsi</button>
      </div>}
      {sheet.type === 'picker' && draft && <ExercisePicker key={sheet.swap ?? 'add'} work={draft.work} swap={sheet.swap} onChoose={exercise => chooseExercise(exercise, sheet.swap)} />}
      {sheet.type === 'account' && <div className="space-y-4">
        {authUser ? <>
          <div className="rounded-lg border border-line bg-raised p-4 space-y-1">
            <p className="text-sm font-bold text-bright">{authUser.user_metadata?.full_name || 'Pengguna Google'}</p>
            <p className={label}>{authUser.email}</p>
            <p className="text-xs text-accent pt-1">✓ Sinkronisasi cloud aktif antara HP &amp; PC</p>
          </div>
          <button type="button" onClick={() => { setSheet(null); setShowOnboarding(true) }} className={`${primary} w-full`}>
            Ganti Template Jadwal (PPL / Upper-Lower / Full Body / Custom)
          </button>
          <button type="button" onClick={handleGoogleLogout} className={`${secondary} w-full`}>
            Keluar dari Akun
          </button>
        </> : <>
          <p className="text-sm leading-relaxed text-muted">Masuk pakai akun Google biar jadwal latihan, riwayat beban, dan foto timbanganmu otomatis sinkron antara HP dan PC/Laptop.</p>
          {!isSupabaseConfigured && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 leading-relaxed">
              <strong>Supabase belum dikonfigurasi:</strong> Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di <code>.env.local</code> atau Vercel Environment Variables, lalu jalankan <code>supabase/schema.sql</code>.
            </div>
          )}
          {authError && (
            <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 leading-relaxed">
              <strong>Gagal Login:</strong> {authError}
            </div>
          )}
          <button type="button" onClick={handleGoogleLogin} disabled={!isSupabaseConfigured || authBusy} className={`${primary} w-full disabled:opacity-50`}>
            {authBusy ? 'Mengarahkan ke Google...' : 'Masuk dengan Google'}
          </button>
          <button type="button" onClick={() => { setSheet(null); setShowOnboarding(true) }} className={`${secondary} w-full`}>
            Atur / Pilih Template Jadwal Sekarang (Mode Lokal)
          </button>
        </>}
      </div>}
      {sheet.type === 'body' && <BodyForm body={body} onSave={next => { setBody(next); setSheet(null); setFeedback(authUser ? 'Catatan berat disimpan & disinkronkan ke cloud.' : 'Catatan berat disimpan di browser ini.'); if (authUser) void saveWeightEntryToCloud(authUser.id, next).catch(() => {}) }} />}
      {sheet.type === 'history' && <><Activity logs={sorted} onSelect={log => setSheet({ type: 'log', log })} />{sorted.some(l => l.id.startsWith('contoh-')) && <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p className={label}>Sesi yang kamu catat tidak akan dihapus.</p><button type="button" onClick={() => { setLogs(current => current.filter(l => !l.id.startsWith('contoh-'))); setSheet(null) }} className={secondary}>Hapus data contoh</button></div>}</>}
      {sheet.type === 'log' && <div><p className={label}>{dayLabel(new Date(sheet.log.date), true)} · {sheet.log.minutes} menit · {fmt(volume(sheet.log.work))} kg</p><ul className="mt-3 divide-y divide-line">{sheet.log.work.filter(w => w.sets.some(s => s.done)).map(w => <li key={w.name} className="py-3"><p className="text-sm font-semibold">{w.name}</p><p className={`${label} mt-1`}>{w.sets.filter(s => s.done).map(s => `${fmt(s.kg)} kg × ${s.reps}`).join(' · ')}</p></li>)}</ul>
        {sheet.log.treadmill && <div className="border-t border-line py-3"><p className="mb-2 text-sm font-semibold">Treadmill</p><TreadmillTargets target={sheet.log.treadmill} /></div>}
        {sheet.log.reflection && <p className={`${label} border-t border-line pt-3`}>Sesi terasa <strong className="text-bright">{sheet.log.reflection.feeling}</strong> · {sheet.log.reflection.fatigue.join(', ')}</p>}
      </div>}
      {sheet.type === 'guide' && <ul className="space-y-3 text-sm leading-relaxed text-muted"><li><strong className="text-bright">Progres bertahap.</strong> Naikkan repetisi atau beban sedikit demi sedikit sambil menjaga teknik.</li><li><strong className="text-bright">Sisakan 1–3 repetisi.</strong> Banyak set hipertrofi bisa efektif tanpa mencapai gagal otot.</li><li><strong className="text-bright">Istirahat sesuai kebutuhan.</strong> Mulai dari 2 menit untuk gerakan majemuk dan tambah bila performa belum pulih.</li></ul>}
      {sheet.type === 'discard' && <><p className={label}>Set dan catatan treadmill dari sesi ini tidak akan disimpan.</p><button type="button" onClick={() => { setDraft(null); setSheet(null); leaveWorkout(); setFeedback('Sesi dibatalkan.') }} className={`${secondary} mt-4`}>Ya, batalkan sesi</button></>}
      {sheet.type === 'install' && <div className="space-y-3 text-sm leading-relaxed text-muted">{installed ? <p>GymPulse sudah terpasang di perangkat ini.</p> : <><p><strong className="text-bright">Android atau desktop:</strong> buka menu browser, lalu pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</p><p><strong className="text-bright">iPhone:</strong> buka GymPulse di Safari, ketuk <strong>Bagikan</strong>, lalu pilih <strong>Tambah ke Layar Utama</strong>.</p><p>Jika opsi tidak muncul di panel pratinjau, buka aplikasi di tab browser terpisah.</p></>}<p>Riwayat disimpan di browser perangkat ini dan tidak disinkronkan.</p></div>}
    </Sheet>}
  </>
}
