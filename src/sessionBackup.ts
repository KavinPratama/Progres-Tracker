export const feelings = ['Ringan', 'Pas', 'Berat'] as const
export const fatigueReasons = ['Fit', 'Kurang Tidur', 'Capek Kerja', 'Kurang Makan', 'DOMS'] as const
export type Feeling = (typeof feelings)[number]
export type Fatigue = (typeof fatigueReasons)[number]
export type Reflection = { feeling: Feeling; fatigue: Fatigue[] }
export type Set = { kg: number; reps: number; done: boolean; prior?: boolean; editedKg?: boolean; editedReps?: boolean }
export type Work = { name: string; muscle: string; sets: Set[]; rest?: number; targetReps?: number }
export type Treadmill = { minutes: number; incline: number; speed: number }
export type Log = { id: string; plan: number; date: string; minutes: number; work: Work[]; title?: string; treadmill?: Treadmill; reflection?: Reflection }

export const maxBackupBytes = 5 * 1024 * 1024
const format = 'gympulse-session-backup'
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isNumber = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max && v.trim().length > 0
const isChoice = <T extends string>(v: unknown, choices: readonly T[]): v is T => choices.some(choice => choice === v)

function invalid(row: number): never {
  throw new Error(`Sesi ke-${row} berisi data yang tidak valid. Tidak ada sesi yang diimpor.`)
}

export function decodeBackup(raw: string, planCount: number): Log[] {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new Error('File tidak bisa dibaca sebagai JSON.') }
  if (!isRecord(value) || value.format !== format || value.version !== 1 || !Array.isArray(value.sessions)) {
    throw new Error('Pilih file cadangan riwayat yang diekspor dari GymPulse.')
  }
  if (value.sessions.length > 15000) throw new Error('Cadangan ini memuat terlalu banyak sesi.')
  return value.sessions.map((row: unknown, i: number): Log => {
    const fail = () => invalid(i + 1)
    if (!isRecord(row) || !isText(row.id, 128) || !isNumber(row.plan, 0, planCount - 1) || !Number.isInteger(row.plan)
      || !isText(row.date, 64) || !Number.isFinite(Date.parse(row.date)) || !isNumber(row.minutes, 0, 1000000)
      || (row.title !== undefined && !isText(row.title, 160)) || !Array.isArray(row.work) || row.work.length > 100) return fail()

    const work: Work[] = row.work.map((entry: unknown): Work => {
      if (!isRecord(entry) || !isText(entry.name, 160) || !isText(entry.muscle, 160)
        || !Array.isArray(entry.sets) || entry.sets.length > 1000) return fail()
      const sets: Set[] = entry.sets.map((set: unknown): Set => {
        if (!isRecord(set) || typeof set.done !== 'boolean' || !isNumber(set.kg, 0, 1000000)
          || !isNumber(set.reps, set.done ? 1 : 0, 1000000) || !Number.isInteger(set.reps)) return fail()
        return { kg: set.kg, reps: set.reps, done: set.done }
      })
      return { name: entry.name, muscle: entry.muscle, sets, rest: isNumber(entry.rest, 0, 3600) ? entry.rest : undefined, targetReps: isNumber(entry.targetReps, 1, 1000) ? entry.targetReps : undefined }
    })

    let treadmill: Treadmill | undefined
    if (row.treadmill !== undefined) {
      const t = row.treadmill
      if (!isRecord(t) || !isNumber(t.minutes, 0, 240) || !isNumber(t.incline, 0, 40) || !isNumber(t.speed, 0, 30)) return fail()
      treadmill = { minutes: t.minutes, incline: t.incline, speed: t.speed }
    }
    let reflection: Reflection | undefined
    if (row.reflection !== undefined) {
      const r = row.reflection
      if (!isRecord(r) || !isChoice(r.feeling, feelings) || !Array.isArray(r.fatigue) || r.fatigue.length > fatigueReasons.length
        || !r.fatigue.every((item: unknown): item is Fatigue => isChoice(item, fatigueReasons))) return fail()
      reflection = { feeling: r.feeling, fatigue: [...new Set<Fatigue>(r.fatigue)] }
    }
    return { id: row.id, plan: row.plan, date: new Date(row.date).toISOString(), minutes: row.minutes, title: typeof row.title === 'string' ? row.title : undefined, work, treadmill, reflection }
  })
}

export function encodeBackup(logs: Log[]): string {
  return JSON.stringify({ format, version: 1, exportedAt: new Date().toISOString(), sessions: logs }, null, 2)
}

export function mergeSessions(current: Log[], incoming: Log[]) {
  const ids = new Set(current.map(log => log.id))
  const added = incoming.filter(log => {
    if (ids.has(log.id)) return false
    ids.add(log.id)
    return true
  })
  return { logs: [...current, ...added], added: added.length, duplicates: incoming.length - added.length }
}

export const estimate1RM = (set: Set) => set.reps === 1 ? set.kg : set.kg * (1 + set.reps / 30)
