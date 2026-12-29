import type { WeightEntry, WorkoutSessionLog } from '../types/gym'

export function generateDemoWeightEntries(now: Date = new Date()): WeightEntry[] {
  const daysAgo = (n: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - n)
    d.setHours(7, 15, 0, 0)
    return d.toISOString()
  }

  return [
    {
      id: 'demo-w-1',
      dateISO: daysAgo(21),
      weightKg: 72.4,
      note: 'Timbang awal Minggu pagi',
    },
    {
      id: 'demo-w-2',
      dateISO: daysAgo(14),
      weightKg: 71.9,
      note: 'Minggu ke-2 — rutin treadmill 15 mnt',
    },
    {
      id: 'demo-w-3',
      dateISO: daysAgo(7),
      weightKg: 71.3,
      note: 'Minggu ke-3 — beban bench naik, berat badan turun sehat',
    },
  ]
}

export function generateDemoLogs(now: Date = new Date()): WorkoutSessionLog[] {
  const daysAgo = (n: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - n)
    d.setHours(18, 30, 0, 0)
    return d.toISOString()
  }

  return [
    {
      id: 'demo-1',
      dateISO: daysAgo(18),
      dayKey: 'monday',
      splitName: 'Push Day',
      durationMinutes: 54,
      feeling: 'good',
      fatigueReason: 'fit_optimal',
      notes: 'Minggu pertama pakai jadwal Opsi A, form bench press stabil.',
      prsAchieved: [],
      treadmill: { completed: true, durationMin: 15, incline: 4, speedKmh: 5.0 },
      exercises: [
        {
          exerciseId: 'barbell-bench-press',
          sets: [
            { setNumber: 1, weightKg: 50, reps: 7, completed: true },
            { setNumber: 2, weightKg: 50, reps: 7, completed: true },
            { setNumber: 3, weightKg: 50, reps: 6, completed: true },
          ],
        },
        {
          exerciseId: 'incline-db-press',
          sets: [
            { setNumber: 1, weightKg: 18, reps: 9, completed: true },
            { setNumber: 2, weightKg: 18, reps: 8, completed: true },
            { setNumber: 3, weightKg: 18, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'db-lateral-raise',
          sets: [
            { setNumber: 1, weightKg: 8, reps: 13, completed: true },
            { setNumber: 2, weightKg: 8, reps: 12, completed: true },
            { setNumber: 3, weightKg: 8, reps: 12, completed: true },
          ],
        },
        {
          exerciseId: 'overhead-cable-triceps',
          sets: [
            { setNumber: 1, weightKg: 17.5, reps: 11, completed: true },
            { setNumber: 2, weightKg: 17.5, reps: 10, completed: true },
            { setNumber: 3, weightKg: 17.5, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-2',
      dateISO: daysAgo(17),
      dayKey: 'tuesday',
      splitName: 'Pull Day',
      durationMinutes: 52,
      feeling: 'light',
      fatigueReason: 'fit_optimal',
      prsAchieved: [],
      treadmill: { completed: true, durationMin: 15, incline: 4, speedKmh: 5.2 },
      exercises: [
        {
          exerciseId: 'wide-lat-pulldown',
          sets: [
            { setNumber: 1, weightKg: 45, reps: 9, completed: true },
            { setNumber: 2, weightKg: 45, reps: 9, completed: true },
            { setNumber: 3, weightKg: 45, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'seated-cable-row',
          sets: [
            { setNumber: 1, weightKg: 45, reps: 9, completed: true },
            { setNumber: 2, weightKg: 45, reps: 8, completed: true },
            { setNumber: 3, weightKg: 45, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'rope-face-pull',
          sets: [
            { setNumber: 1, weightKg: 17.5, reps: 14, completed: true },
            { setNumber: 2, weightKg: 17.5, reps: 13, completed: true },
            { setNumber: 3, weightKg: 17.5, reps: 12, completed: true },
          ],
        },
        {
          exerciseId: 'incline-db-curl',
          sets: [
            { setNumber: 1, weightKg: 10, reps: 11, completed: true },
            { setNumber: 2, weightKg: 10, reps: 10, completed: true },
            { setNumber: 3, weightKg: 10, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-3',
      dateISO: daysAgo(11),
      dayKey: 'monday',
      splitName: 'Push Day',
      durationMinutes: 56,
      feeling: 'heavy',
      fatigueReason: 'tidur_kurang',
      notes: 'Tidur cuma 5 jam semalam, terasa agak berat tapi rep tetap bertahan.',
      prsAchieved: ['barbell-bench-press'],
      treadmill: { completed: true, durationMin: 12, incline: 3.5, speedKmh: 5.0 },
      exercises: [
        {
          exerciseId: 'barbell-bench-press',
          sets: [
            { setNumber: 1, weightKg: 50, reps: 8, completed: true },
            { setNumber: 2, weightKg: 50, reps: 7, completed: true },
            { setNumber: 3, weightKg: 50, reps: 7, completed: true },
          ],
        },
        {
          exerciseId: 'incline-db-press',
          sets: [
            { setNumber: 1, weightKg: 18, reps: 9, completed: true },
            { setNumber: 2, weightKg: 18, reps: 9, completed: true },
            { setNumber: 3, weightKg: 18, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'db-lateral-raise',
          sets: [
            { setNumber: 1, weightKg: 8, reps: 14, completed: true },
            { setNumber: 2, weightKg: 8, reps: 13, completed: true },
            { setNumber: 3, weightKg: 8, reps: 12, completed: true },
          ],
        },
        {
          exerciseId: 'overhead-cable-triceps',
          sets: [
            { setNumber: 1, weightKg: 17.5, reps: 12, completed: true },
            { setNumber: 2, weightKg: 17.5, reps: 11, completed: true },
            { setNumber: 3, weightKg: 17.5, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-4',
      dateISO: daysAgo(9),
      dayKey: 'wednesday',
      splitName: 'Lower Day',
      durationMinutes: 58,
      feeling: 'good',
      fatigueReason: 'fit_optimal',
      prsAchieved: ['hack-squat', 'barbell-rdl'],
      treadmill: { completed: true, durationMin: 10, incline: 2, speedKmh: 4.5 },
      exercises: [
        {
          exerciseId: 'hack-squat',
          sets: [
            { setNumber: 1, weightKg: 65, reps: 8, completed: true },
            { setNumber: 2, weightKg: 65, reps: 8, completed: true },
            { setNumber: 3, weightKg: 65, reps: 7, completed: true },
          ],
        },
        {
          exerciseId: 'barbell-rdl',
          sets: [
            { setNumber: 1, weightKg: 60, reps: 9, completed: true },
            { setNumber: 2, weightKg: 60, reps: 8, completed: true },
            { setNumber: 3, weightKg: 60, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'leg-extension',
          sets: [
            { setNumber: 1, weightKg: 42.5, reps: 12, completed: true },
            { setNumber: 2, weightKg: 42.5, reps: 11, completed: true },
            { setNumber: 3, weightKg: 42.5, reps: 10, completed: true },
          ],
        },
        {
          exerciseId: 'seated-leg-curl',
          sets: [
            { setNumber: 1, weightKg: 37.5, reps: 12, completed: true },
            { setNumber: 2, weightKg: 37.5, reps: 11, completed: true },
            { setNumber: 3, weightKg: 37.5, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-5',
      dateISO: daysAgo(4),
      dayKey: 'monday',
      splitName: 'Push Day',
      durationMinutes: 55,
      feeling: 'light',
      fatigueReason: 'fit_optimal',
      notes: 'Jumat istirahat penuh bikin tenaga balik! Bench press naik ke 52.5kg.',
      prsAchieved: ['barbell-bench-press', 'incline-db-press'],
      treadmill: { completed: true, durationMin: 15, incline: 4.5, speedKmh: 5.2 },
      exercises: [
        {
          exerciseId: 'barbell-bench-press',
          sets: [
            { setNumber: 1, weightKg: 52.5, reps: 8, completed: true },
            { setNumber: 2, weightKg: 52.5, reps: 7, completed: true },
            { setNumber: 3, weightKg: 52.5, reps: 7, completed: true },
          ],
        },
        {
          exerciseId: 'incline-db-press',
          sets: [
            { setNumber: 1, weightKg: 20, reps: 9, completed: true },
            { setNumber: 2, weightKg: 20, reps: 8, completed: true },
            { setNumber: 3, weightKg: 20, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'db-lateral-raise',
          sets: [
            { setNumber: 1, weightKg: 9, reps: 13, completed: true },
            { setNumber: 2, weightKg: 9, reps: 12, completed: true },
            { setNumber: 3, weightKg: 9, reps: 12, completed: true },
          ],
        },
        {
          exerciseId: 'overhead-cable-triceps',
          sets: [
            { setNumber: 1, weightKg: 20, reps: 11, completed: true },
            { setNumber: 2, weightKg: 20, reps: 10, completed: true },
            { setNumber: 3, weightKg: 20, reps: 10, completed: true },
          ],
        },
      ],
    },
    {
      id: 'demo-6',
      dateISO: daysAgo(2),
      dayKey: 'tuesday',
      splitName: 'Pull Day',
      durationMinutes: 51,
      feeling: 'good',
      fatigueReason: 'fit_optimal',
      prsAchieved: ['wide-lat-pulldown', 'seated-cable-row'],
      treadmill: { completed: true, durationMin: 15, incline: 4.5, speedKmh: 5.3 },
      exercises: [
        {
          exerciseId: 'wide-lat-pulldown',
          sets: [
            { setNumber: 1, weightKg: 50, reps: 9, completed: true },
            { setNumber: 2, weightKg: 50, reps: 8, completed: true },
            { setNumber: 3, weightKg: 50, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'seated-cable-row',
          sets: [
            { setNumber: 1, weightKg: 50, reps: 9, completed: true },
            { setNumber: 2, weightKg: 50, reps: 8, completed: true },
            { setNumber: 3, weightKg: 50, reps: 8, completed: true },
          ],
        },
        {
          exerciseId: 'rope-face-pull',
          sets: [
            { setNumber: 1, weightKg: 20, reps: 14, completed: true },
            { setNumber: 2, weightKg: 20, reps: 13, completed: true },
            { setNumber: 3, weightKg: 20, reps: 12, completed: true },
          ],
        },
        {
          exerciseId: 'incline-db-curl',
          sets: [
            { setNumber: 1, weightKg: 12, reps: 10, completed: true },
            { setNumber: 2, weightKg: 12, reps: 10, completed: true },
            { setNumber: 3, weightKg: 12, reps: 9, completed: true },
          ],
        },
      ],
    },
  ]
}
