import type { Log, Treadmill } from '../sessionBackup'
import { supabase } from './supabase'

export interface SyncProfile {
  id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  height_cm: number
  target_kg: number
  daily_calorie_target: number
  daily_protein_target: number
  selected_split_template: string | null
  onboarding_completed: boolean
}

export interface SyncedBodyCheckIn {
  kg: number
  height: number
  target: number
  date: string | null
  photo?: string
}

export interface SyncedDayPlan {
  mode: 'train' | 'rest'
  base: number
  title: string
  lifts: { name: string; sets: number; reps: number; rest: number }[]
  treadmill: Treadmill | null
  recovery: {
    activity: 'rest' | 'treadmill' | 'cycling' | 'running' | 'swimming' | 'sports' | 'stretching'
    minutes: number
    note: string
  }
}

export async function fetchUserProfile(userId: string): Promise<SyncProfile | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data as SyncProfile | null
}

export async function upsertUserProfile(
  userId: string,
  patch: Partial<Omit<SyncProfile, 'id'>>
) {
  if (!supabase) return
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' })
  if (error) throw error
}

export async function fetchWorkoutPlans(
  userId: string
): Promise<Partial<Record<number, SyncedDayPlan>>> {
  if (!supabase) return {}
  const { data, error } = await supabase
    .from('workout_plans')
    .select('day_index, program_json')
    .eq('user_id', userId)
  if (error) throw error

  const result: Partial<Record<number, SyncedDayPlan>> = {}
  for (const row of data ?? []) {
    result[row.day_index as number] = row.program_json as SyncedDayPlan
  }
  return result
}

export async function saveAllWorkoutPlans(
  userId: string,
  dayPlans: Record<number, SyncedDayPlan>
) {
  if (!supabase) return
  const rows = Object.entries(dayPlans).map(([idx, program]) => ({
    user_id: userId,
    day_index: Number(idx),
    program_json: program,
    updated_at: new Date().toISOString(),
  }))
  const { error } = await supabase
    .from('workout_plans')
    .upsert(rows, { onConflict: 'user_id,day_index' })
  if (error) throw error
}

export async function saveSingleWorkoutPlan(
  userId: string,
  dayIndex: number,
  program: SyncedDayPlan
) {
  if (!supabase) return
  const { error } = await supabase.from('workout_plans').upsert(
    {
      user_id: userId,
      day_index: dayIndex,
      program_json: program,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,day_index' }
  )
  if (error) throw error
}

export async function fetchWorkoutSessions(userId: string): Promise<Log[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('client_id, plan_index, session_date, minutes, work_json, reflection_json, treadmill_json')
    .eq('user_id', userId)
    .order('session_date', { ascending: false })
  if (error) throw error

  return (data ?? []).map((row) => ({
    id: row.client_id as string,
    plan: row.plan_index as number,
    date: row.session_date as string,
    minutes: row.minutes as number,
    work: row.work_json as Log['work'],
    reflection: (row.reflection_json as Log['reflection']) ?? undefined,
    treadmill: (row.treadmill_json as Log['treadmill']) ?? undefined,
  }))
}

export async function upsertWorkoutSession(userId: string, log: Log) {
  if (!supabase) return
  const { error } = await supabase.from('workout_sessions').upsert(
    {
      user_id: userId,
      client_id: log.id,
      plan_index: log.plan,
      session_date: log.date,
      minutes: log.minutes,
      work_json: log.work,
      reflection_json: log.reflection ?? null,
      treadmill_json: log.treadmill ?? null,
    },
    { onConflict: 'user_id,client_id' }
  )
  if (error) throw error
}

export async function uploadGymPhotoDataUrl(
  userId: string,
  folder: 'scale' | 'food',
  dataUrl: string
): Promise<string> {
  if (!supabase || !dataUrl.startsWith('data:')) return dataUrl
  try {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    const path = `${userId}/${folder}/${Date.now()}.jpg`
    const { error } = await supabase.storage
      .from('gym-photos')
      .upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: true })
    if (error) return dataUrl
    const { data } = supabase.storage.from('gym-photos').getPublicUrl(path)
    return data.publicUrl || dataUrl
  } catch {
    return dataUrl
  }
}

export async function fetchLatestWeightEntry(
  userId: string
): Promise<SyncedBodyCheckIn | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('weight_entries')
    .select('weight_kg, height_cm, target_kg, photo_url, recorded_at')
    .eq('user_id', userId)
    .order('recorded_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  return {
    kg: Number(data.weight_kg),
    height: Number(data.height_cm),
    target: Number(data.target_kg ?? 72),
    date: data.recorded_at as string,
    photo: (data.photo_url as string | null) ?? undefined,
  }
}

export async function saveWeightEntryToCloud(
  userId: string,
  entry: SyncedBodyCheckIn
) {
  if (!supabase) return
  let photoUrl = entry.photo
  if (photoUrl && photoUrl.startsWith('data:')) {
    photoUrl = await uploadGymPhotoDataUrl(userId, 'scale', photoUrl)
  }

  const { error } = await supabase.from('weight_entries').insert({
    user_id: userId,
    weight_kg: entry.kg,
    height_cm: entry.height,
    target_kg: entry.target,
    photo_url: photoUrl ?? null,
    recorded_at: entry.date ?? new Date().toISOString(),
  })
  if (error) throw error

  await upsertUserProfile(userId, {
    height_cm: entry.height,
    target_kg: entry.target,
  })
}
