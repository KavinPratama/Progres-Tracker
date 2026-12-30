import { useState } from 'react'
import type { SyncedDayPlan } from '../lib/syncService'

export type SplitTemplateId =
  | 'opsi_a'
  | 'ppl'
  | 'upper_lower'
  | 'full_body'
  | 'custom'

type DayRole =
  | 'rest'
  | 'push'
  | 'pull'
  | 'legs'
  | 'upper_a'
  | 'upper_b'
  | 'lower_a'
  | 'lower_b'
  | 'full_body'

const WEEKDAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

function buildDayProgram(role: DayRole): SyncedDayPlan {
  if (role === 'rest') {
    return {
      mode: 'rest',
      base: 0,
      title: 'Istirahat / Kardio Ringan',
      lifts: [],
      treadmill: null,
      recovery: {
        activity: 'treadmill',
        minutes: 25,
        note: 'Jalan santai dengan intensitas ringan atau istirahat penuh.',
      },
    }
  }

  if (role === 'push') {
    return {
      mode: 'train',
      base: 0,
      title: 'Push Day — Dada, Bahu & Trisep',
      lifts: [
        { name: 'Barbell Bench Press', sets: 3, reps: 8, rest: 120 },
        { name: 'Dumbbell Shoulder Press', sets: 3, reps: 10, rest: 120 },
        { name: 'Cable Lateral Raise', sets: 3, reps: 14, rest: 90 },
        { name: 'Triceps Pushdown', sets: 3, reps: 12, rest: 90 },
      ],
      treadmill: { minutes: 15, incline: 3, speed: 4.5 },
      recovery: { activity: 'rest', minutes: 0, note: '' },
    }
  }

  if (role === 'pull') {
    return {
      mode: 'train',
      base: 2,
      title: 'Pull Day — Punggung & Bisep',
      lifts: [
        { name: 'Lat Pulldown', sets: 3, reps: 10, rest: 120 },
        { name: 'Seated Cable Row', sets: 3, reps: 10, rest: 120 },
        { name: 'Neutral-Grip Pulldown', sets: 2, reps: 10, rest: 120 },
        { name: 'Dumbbell Curl', sets: 3, reps: 12, rest: 90 },
      ],
      treadmill: { minutes: 15, incline: 3, speed: 4.5 },
      recovery: { activity: 'rest', minutes: 0, note: '' },
    }
  }

  if (role === 'legs' || role === 'lower_a') {
    return {
      mode: 'train',
      base: 1,
      title: role === 'legs' ? 'Leg Day — Kuadrisep, Hamstring & Glute' : 'Lower A — Kuadrisep & Glute',
      lifts: [
        { name: 'Barbell Squat', sets: 3, reps: 8, rest: 150 },
        { name: 'Romanian Deadlift', sets: 3, reps: 8, rest: 150 },
        { name: 'Leg Press', sets: 3, reps: 10, rest: 120 },
        { name: 'Lying Leg Curl', sets: 3, reps: 10, rest: 90 },
      ],
      treadmill: { minutes: 10, incline: 1, speed: 4.0 },
      recovery: { activity: 'rest', minutes: 0, note: '' },
    }
  }

  if (role === 'lower_b') {
    return {
      mode: 'train',
      base: 3,
      title: 'Lower B — Hamstring & Glute',
      lifts: [
        { name: 'Romanian Deadlift', sets: 3, reps: 8, rest: 150 },
        { name: 'Leg Press', sets: 3, reps: 10, rest: 120 },
        { name: 'Lying Leg Curl', sets: 3, reps: 10, rest: 90 },
        { name: 'Goblet Squat', sets: 3, reps: 10, rest: 120 },
      ],
      treadmill: { minutes: 10, incline: 1, speed: 4.0 },
      recovery: { activity: 'rest', minutes: 0, note: '' },
    }
  }

  if (role === 'upper_a') {
    return {
      mode: 'train',
      base: 0,
      title: 'Upper A — Dada & Punggung',
      lifts: [
        { name: 'Barbell Bench Press', sets: 3, reps: 8, rest: 120 },
        { name: 'Lat Pulldown', sets: 3, reps: 10, rest: 120 },
        { name: 'Dumbbell Shoulder Press', sets: 3, reps: 10, rest: 120 },
        { name: 'Cable Lateral Raise', sets: 3, reps: 14, rest: 90 },
        { name: 'Triceps Pushdown', sets: 3, reps: 12, rest: 90 },
      ],
      treadmill: { minutes: 15, incline: 3, speed: 4.5 },
      recovery: { activity: 'rest', minutes: 0, note: '' },
    }
  }

  if (role === 'upper_b') {
    return {
      mode: 'train',
      base: 2,
      title: 'Upper B — Bahu, Punggung & Lengan',
      lifts: [
        { name: 'Lat Pulldown', sets: 3, reps: 10, rest: 120 },
        { name: 'Dumbbell Bench Press', sets: 3, reps: 10, rest: 120 },
        { name: 'Seated Cable Row', sets: 3, reps: 10, rest: 120 },
        { name: 'Dumbbell Lateral Raise', sets: 3, reps: 12, rest: 90 },
        { name: 'Dumbbell Curl', sets: 3, reps: 12, rest: 90 },
      ],
      treadmill: { minutes: 15, incline: 3, speed: 4.5 },
      recovery: { activity: 'rest', minutes: 0, note: '' },
    }
  }

  // full_body
  return {
    mode: 'train',
    base: 0,
    title: 'Full Body — Efisien Seluruh Tubuh',
    lifts: [
      { name: 'Leg Press', sets: 3, reps: 10, rest: 120 },
      { name: 'Dumbbell Bench Press', sets: 3, reps: 10, rest: 120 },
      { name: 'Seated Cable Row', sets: 3, reps: 10, rest: 120 },
      { name: 'Romanian Deadlift', sets: 3, reps: 8, rest: 150 },
      { name: 'Cable Lateral Raise', sets: 3, reps: 14, rest: 90 },
    ],
    treadmill: { minutes: 15, incline: 3, speed: 4.5 },
    recovery: { activity: 'rest', minutes: 0, note: '' },
  }
}

export const SPLIT_PRESETS: {
  id: SplitTemplateId
  title: string
  badge: string
  summary: string
  roles: DayRole[]
}[] = [
  {
    id: 'opsi_a',
    title: 'Push / Pull / Lower / Upper / Full Body (5 Hari)',
    badge: 'Rekomendasi Anti-Overtrain',
    summary: 'Sen Push • Sel Pull • Rab Lower • Kam Upper • Jum Rest • Sab Full Body • Min Rest',
    roles: ['push', 'pull', 'legs', 'upper_a', 'rest', 'full_body', 'rest'],
  },
  {
    id: 'ppl',
    title: 'Push / Pull / Legs (PPL 5 Hari)',
    badge: 'Populer',
    summary: 'Sen Push • Sel Pull • Rab Legs • Kam Rest • Jum Push • Sab Pull • Min Rest',
    roles: ['push', 'pull', 'legs', 'rest', 'push', 'pull', 'rest'],
  },
  {
    id: 'upper_lower',
    title: 'Upper / Lower (4 Hari)',
    badge: 'Seimbang',
    summary: 'Sen Upper A • Sel Lower A • Rab Rest • Kam Upper B • Jum Lower B • Sab & Min Rest',
    roles: ['upper_a', 'lower_a', 'rest', 'upper_b', 'lower_b', 'rest', 'rest'],
  },
  {
    id: 'full_body',
    title: 'Full Body (3 Hari)',
    badge: 'Jadwal Padat',
    summary: 'Sen Full Body • Sel Rest • Rab Full Body • Kam Rest • Jum Full Body • Sab & Min Rest',
    roles: ['full_body', 'rest', 'full_body', 'rest', 'full_body', 'rest', 'rest'],
  },
]

const ROLE_OPTIONS: { id: DayRole; label: string }[] = [
  { id: 'rest', label: 'Rest / Kardio' },
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'legs', label: 'Legs / Lower' },
  { id: 'upper_a', label: 'Upper' },
  { id: 'full_body', label: 'Full Body' },
]

export function buildWeekPlansFromRoles(roles: DayRole[]): Record<number, SyncedDayPlan> {
  const result: Record<number, SyncedDayPlan> = {}
  roles.forEach((role, idx) => {
    result[idx] = buildDayProgram(role)
  })
  return result
}

interface SplitOnboardingProps {
  userName?: string | null
  onComplete: (templateId: SplitTemplateId, weekPlans: Record<number, SyncedDayPlan>) => void
  onSkip?: () => void
}

export function SplitOnboarding({ userName, onComplete, onSkip }: SplitOnboardingProps) {
  const [selectedId, setSelectedId] = useState<SplitTemplateId>('opsi_a')
  const [customRoles, setCustomRoles] = useState<DayRole[]>([
    'push',
    'pull',
    'legs',
    'upper_a',
    'rest',
    'full_body',
    'rest',
  ])

  const handleConfirm = () => {
    if (selectedId === 'custom') {
      onComplete('custom', buildWeekPlansFromRoles(customRoles))
      return
    }
    const preset = SPLIT_PRESETS.find((p) => p.id === selectedId) ?? SPLIT_PRESETS[0]
    onComplete(preset.id, buildWeekPlansFromRoles(preset.roles))
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(6, 8, 12, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#11151d',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '20px',
          padding: '24px',
          color: '#f3f5f8',
          boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
        }}
      >
        <div style={{ marginBottom: '18px' }}>
          <div
            style={{
              display: 'inline-block',
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#34d399',
              background: 'rgba(16,185,129,0.14)',
              padding: '4px 10px',
              borderRadius: '999px',
              marginBottom: '8px',
            }}
          >
            Atur Program Latihanmu
          </div>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
            {userName ? `Halo ${userName.split(' ')[0]}, ` : ''}Biasanya Kamu Pakai Jadwal Apa?
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: '13px', color: '#9ca3af', lineHeight: 1.5 }}>
            Pilih pola latihanmu sekarang. Jadwal ini otomatis tersinkron ke akun Google-mu dan tetap bisa diubah kapan saja.
          </p>
        </div>

        <div style={{ display: 'grid', gap: '10px', marginBottom: '16px' }}>
          {SPLIT_PRESETS.map((preset) => {
            const active = selectedId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedId(preset.id)}
                style={{
                  textAlign: 'left',
                  padding: '14px 16px',
                  borderRadius: '14px',
                  background: active ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.03)',
                  border: active
                    ? '1.5px solid #10b981'
                    : '1px solid rgba(255,255,255,0.08)',
                  color: '#f3f5f8',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px' }}>{preset.title}</span>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: active ? '#34d399' : '#9ca3af',
                      background: 'rgba(255,255,255,0.06)',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {preset.badge}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
                  {preset.summary}
                </div>
              </button>
            )
          })}

          {/* Custom Split Option */}
          <button
            type="button"
            onClick={() => setSelectedId('custom')}
            style={{
              textAlign: 'left',
              padding: '14px 16px',
              borderRadius: '14px',
              background:
                selectedId === 'custom'
                  ? 'rgba(16, 185, 129, 0.12)'
                  : 'rgba(255,255,255,0.03)',
              border:
                selectedId === 'custom'
                  ? '1.5px solid #10b981'
                  : '1px solid rgba(255,255,255,0.08)',
              color: '#f3f5f8',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700, fontSize: '14px' }}>
                Isi Sendiri / Custom Jadwal (Senin–Minggu)
              </span>
              <span style={{ fontSize: '11px', color: '#9ca3af' }}>Fleksibel</span>
            </div>
            <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
              Tentukan sendiri tiap hari mau Push, Pull, Legs, Upper, Full Body, atau Rest.
            </div>
          </button>
        </div>

        {/* Custom 7-Day Picker */}
        {selectedId === 'custom' && (
          <div
            style={{
              padding: '14px',
              borderRadius: '14px',
              background: 'rgba(0,0,0,0.35)',
              border: '1px solid rgba(255,255,255,0.08)',
              marginBottom: '16px',
              display: 'grid',
              gap: '8px',
            }}
          >
            {WEEKDAY_NAMES.map((dayName, idx) => (
              <div
                key={dayName}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <span style={{ fontSize: '13px', fontWeight: 600, width: '72px' }}>
                  {dayName}
                </span>
                <select
                  value={customRoles[idx]}
                  onChange={(e) => {
                    const next = [...customRoles]
                    next[idx] = e.target.value as DayRole
                    setCustomRoles(next)
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: '10px',
                    background: '#181c26',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#f3f5f8',
                    fontSize: '13px',
                  }}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              style={{
                padding: '11px 16px',
                borderRadius: '12px',
                background: 'rgba(255,255,255,0.07)',
                border: 'none',
                color: '#d1d5db',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Nanti Saja
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            style={{
              flex: 1,
              padding: '12px 18px',
              borderRadius: '12px',
              background: '#10b981',
              border: 'none',
              color: '#06110d',
              fontSize: '14px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Simpan &amp; Mulai Pakai Jadwal Ini
          </button>
        </div>
      </div>
    </div>
  )
}
