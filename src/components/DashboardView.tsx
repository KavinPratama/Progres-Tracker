import React, { useMemo, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Flame,
  Footprints,
  Image as ImageIcon,
  Play,
  Scale,
  Settings2,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import type {
  BodyProfile,
  DayKey,
  WeightEntry,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/gym'
import { getDayKeyFromDate } from '../utils/scienceEngine'

interface DashboardViewProps {
  plans: WorkoutDayPlan[]
  logs: WorkoutSessionLog[]
  bodyProfile: BodyProfile
  weightEntries: WeightEntry[]
  onUpdateBodyProfile: (profile: BodyProfile) => void
  onAddWeightEntry: (entry: WeightEntry) => void
  onDeleteWeightEntry: (id: string) => void
  onStartWorkout: (dayKey: DayKey) => void
  onGoToWorkoutTab: () => void
  onLoadDemoData: () => void
}

function getBmiMeta(bmi: number) {
  if (bmi < 18.5) {
    return {
      label: 'Kurus (Underweight)',
      color: 'text-sky-300',
      badgeBg: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
      markerPercent: Math.max(4, (bmi / 35) * 100),
    }
  }
  if (bmi < 25) {
    return {
      label: 'Ideal (Normal)',
      color: 'text-emerald-400',
      badgeBg: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
      markerPercent: Math.min(96, (bmi / 35) * 100),
    }
  }
  if (bmi < 30) {
    return {
      label: 'Berlebih (Overweight)',
      color: 'text-amber-300',
      badgeBg: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
      markerPercent: Math.min(96, (bmi / 35) * 100),
    }
  }
  return {
    label: 'Obesitas',
    color: 'text-rose-400',
    badgeBg: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
    markerPercent: Math.min(96, (bmi / 35) * 100),
  }
}

/** Compress uploaded scale photo to lightweight JPEG base64 (~30-60KB) so localStorage stays fast */
async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxDim = 520
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result))
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      img.onerror = reject
      img.src = String(reader.result)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  plans,
  logs,
  bodyProfile,
  weightEntries,
  onUpdateBodyProfile,
  onAddWeightEntry,
  onDeleteWeightEntry,
  onStartWorkout,
  onGoToWorkoutTab,
  onLoadDemoData,
}) => {
  const todayKey = getDayKeyFromDate()
  const todayPlan = plans.find((p) => p.dayKey === todayKey) ?? plans[0]

  const sortedWeights = useMemo(
    () =>
      [...weightEntries].sort(
        (a, b) => new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime()
      ),
    [weightEntries]
  )

  const latestWeight = sortedWeights[0] ?? null

  // Weigh-in form state
  const [weighModalOpen, setWeighModalOpen] = useState(false)
  const [profileEditOpen, setProfileEditOpen] = useState(false)
  const [inputWeight, setInputWeight] = useState<string>(
    latestWeight ? String(latestWeight.weightKg) : '70'
  )
  const [inputNote, setInputNote] = useState('')
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined)
  const [zoomPhoto, setZoomPhoto] = useState<WeightEntry | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  // Profile form state
  const [heightInput, setHeightInput] = useState(String(bodyProfile.heightCm))
  const [targetWeightInput, setTargetWeightInput] = useState(
    bodyProfile.targetWeightKg ? String(bodyProfile.targetWeightKg) : ''
  )

  // Weekly workout metrics
  const weeklyMetrics = useMemo(() => {
    const now = Date.now()
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000
    const recent = logs.filter((l) => now - new Date(l.dateISO).getTime() <= sevenDaysMs)
    const prCount = recent.reduce((acc, l) => acc + l.prsAchieved.length, 0)
    const cardioMin = recent.reduce(
      (acc, l) => acc + (l.treadmill?.completed ? l.treadmill.durationMin : 0),
      0
    )
    const totalVolumeKg = recent.reduce((sum, l) => {
      return (
        sum +
        l.exercises.reduce(
          (eSum, ex) =>
            eSum +
            ex.sets
              .filter((s) => s.completed)
              .reduce((sSum, s) => sSum + s.weightKg * s.reps, 0),
          0
        )
      )
    }, 0)

    return {
      sessionsDone: recent.length,
      prCount,
      cardioMin,
      totalVolumeKg: Math.round(totalVolumeKg),
    }
  }, [logs])

  // Check if Sunday weigh-in / weekly weigh-in reminder is due
  const weighInStatus = useMemo(() => {
    const isSunday = todayKey === 'sunday'
    if (!latestWeight) {
      return {
        due: true,
        title: isSunday
          ? '📸 Hari Minggu! Waktunya Timbang & Foto Timbangan'
          : '⚖️ Belum Ada Data Timbangan — Yuk Catat Berat Awalmu!',
        subtitle:
          'Foto layar timbangan tiap hari Minggu pagi (setelah bangun & sebelum makan) biar progres BMI dan berat badanmu benar-benar akurat.',
      }
    }
    const diffDays = Math.floor(
      (Date.now() - new Date(latestWeight.dateISO).getTime()) / (1000 * 60 * 60 * 24)
    )
    if (isSunday && diffDays >= 1) {
      return {
        due: true,
        title: '📸 Jadwal Timbang Hari Minggu!',
        subtitle: `Terakhir timbang ${diffDays} hari lalu (${latestWeight.weightKg} kg). Yuk naik ke timbangan & jepret fotonya hari ini!`,
      }
    }
    if (diffDays >= 7) {
      return {
        due: true,
        title: `📸 Sudah ${diffDays} Hari Belum Timbang Mingguan`,
        subtitle:
          'Biar grafik berat badan & BMI tetap up-to-date, yuk catat berat badan + foto timbanganmu hari ini.',
      }
    }
    return {
      due: false,
      title: `Timbangan Mingguan Aman (${diffDays === 0 ? 'Hari ini' : `${diffDays} hari lalu`})`,
      subtitle: 'Jadwal timbang & foto berikutnya: hari Minggu.',
    }
  }, [todayKey, latestWeight])

  // BMI calculation
  const bmiData = useMemo(() => {
    if (!latestWeight || bodyProfile.heightCm <= 0) return null
    const heightM = bodyProfile.heightCm / 100
    const bmi = Math.round((latestWeight.weightKg / (heightM * heightM)) * 10) / 10
    const idealMin = Math.round(18.5 * heightM * heightM * 10) / 10
    const idealMax = Math.round(24.9 * heightM * heightM * 10) / 10
    const meta = getBmiMeta(bmi)
    const prevWeight = sortedWeights[1]
    const deltaKg = prevWeight
      ? Math.round((latestWeight.weightKg - prevWeight.weightKg) * 10) / 10
      : null
    return { bmi, idealMin, idealMax, meta, deltaKg }
  }, [latestWeight, bodyProfile.heightCm, sortedWeights])

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const compressed = await compressImageToDataUrl(file)
      setPhotoPreview(compressed)
    } catch {
      window.alert('Gagal memproses foto timbangan.')
    }
  }

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault()
    const w = Number(inputWeight)
    if (Number.isNaN(w) || w < 20 || w > 300) return
    onAddWeightEntry({
      id: `weight-${Date.now()}`,
      dateISO: new Date().toISOString(),
      weightKg: Math.round(w * 10) / 10,
      photoDataUrl: photoPreview,
      note: inputNote.trim() || undefined,
    })
    setInputNote('')
    setPhotoPreview(undefined)
    setWeighModalOpen(false)
  }

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    const h = Number(heightInput)
    const t = targetWeightInput ? Number(targetWeightInput) : undefined
    if (Number.isNaN(h) || h < 100 || h > 240) return
    onUpdateBodyProfile({
      heightCm: h,
      targetWeightKg: t && !Number.isNaN(t) ? t : undefined,
    })
    setProfileEditOpen(false)
  }

  const chronoWeights = useMemo(() => [...sortedWeights].reverse(), [sortedWeights])

  return (
    <div className="space-y-6">
      {/* Empty state helper */}
      {logs.length === 0 && weightEntries.length === 0 && (
        <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-zinc-900 to-sky-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Baru mulai? Coba isi data contoh 3 minggu dulu!
            </div>
            <p className="text-xs text-zinc-300">
              Langsung lihat tampilan grafik berat badan, BMI, dan progres beban 1RM (bisa dihapus kapan saja).
            </p>
          </div>
          <button
            onClick={onLoadDemoData}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition"
          >
            Muat Contoh Data
          </button>
        </div>
      )}

      {/* Sunday / Weekly Scale Photo Reminder Banner */}
      {weighInStatus.due && (
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-500/15 via-zinc-900 to-emerald-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <div className="text-sm sm:text-base font-extrabold text-amber-300">
              {weighInStatus.title}
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {weighInStatus.subtitle}
            </p>
          </div>
          <button
            onClick={() => {
              setInputWeight(latestWeight ? String(latestWeight.weightKg) : '70')
              setWeighModalOpen(true)
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-extrabold transition flex items-center gap-1.5 shadow-lg shadow-amber-500/15"
          >
            <Camera className="w-4 h-4" /> Catat &amp; Foto Timbangan
          </button>
        </div>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Flame className="w-4 h-4 text-emerald-400" /> Sesi Minggu Ini
          </div>
          <div className="text-2xl font-extrabold text-zinc-100 mt-1">
            {weeklyMetrics.sessionsDone}
            <span className="text-xs font-normal text-zinc-500"> / 5 sesi</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {weeklyMetrics.totalVolumeKg.toLocaleString('id-ID')} kg total beban
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Trophy className="w-4 h-4 text-amber-400" /> Rekor Baru (7 Hari)
          </div>
          <div className="text-2xl font-extrabold text-zinc-100 mt-1">
            {weeklyMetrics.prCount}
            <span className="text-xs font-normal text-zinc-500"> PR</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">Estimasi 1RM meningkat</div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Footprints className="w-4 h-4 text-sky-400" /> Kardio / Treadmill
          </div>
          <div className="text-2xl font-extrabold text-zinc-100 mt-1">
            {weeklyMetrics.cardioMin}
            <span className="text-xs font-normal text-zinc-500"> menit</span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">Dalam 7 hari terakhir</div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <Scale className="w-4 h-4 text-violet-400" /> Berat &amp; BMI
          </div>
          <div className="text-2xl font-extrabold text-zinc-100 mt-1">
            {latestWeight ? `${latestWeight.weightKg} kg` : '--'}
          </div>
          <div className="text-[11px] text-zinc-400 mt-0.5">
            {bmiData ? (
              <span className={bmiData.meta.color}>
                BMI {bmiData.bmi} • {bmiData.meta.label.split(' ')[0]}
              </span>
            ) : (
              'Belum dicatat'
            )}
          </div>
        </div>
      </div>

      {/* Quick Action Today Strip */}
      <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
            Agenda Hari Ini • {todayPlan.dayLabel}
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-zinc-100 mt-1.5">
            {todayPlan.splitName}
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">{todayPlan.focusSummary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onGoToWorkoutTab}
            className="px-3.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition"
          >
            Lihat Detail Hari Ini
          </button>
          {!todayPlan.isRestDay && (
            <button
              onClick={() => onStartWorkout(todayPlan.dayKey)}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold transition flex items-center gap-1.5"
            >
              <Play className="w-4 h-4 fill-current" /> Mulai Latihan Sekarang
            </button>
          )}
        </div>
      </div>

      {/* Body Weight, BMI Gauge & Weekly Scale Photo Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* LEFT: BMI Card + Body Profile */}
        <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-400" /> Status Tubuh &amp; BMI
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Tinggi: <strong className="text-zinc-200">{bodyProfile.heightCm} cm</strong>
                {bodyProfile.targetWeightKg && (
                  <>
                    {' '}
                    • Target:{' '}
                    <strong className="text-emerald-300">{bodyProfile.targetWeightKg} kg</strong>
                  </>
                )}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setProfileEditOpen((v) => !v)}
                className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs"
                title="Atur Tinggi Badan & Target Berat"
              >
                <Settings2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setInputWeight(latestWeight ? String(latestWeight.weightKg) : '70')
                  setWeighModalOpen(true)
                }}
                className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" /> Timbang
              </button>
            </div>
          </div>

          {profileEditOpen && (
            <form
              onSubmit={handleSaveProfile}
              className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-2.5"
            >
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Tinggi Badan (cm)
                </label>
                <input
                  type="number"
                  min={100}
                  max={240}
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-bold text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Target Berat (kg, opsional)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={targetWeightInput}
                  onChange={(e) => setTargetWeightInput(e.target.value)}
                  placeholder="Misal: 68"
                  className="w-full px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-bold text-zinc-100"
                />
              </div>
              <button
                type="submit"
                className="col-span-2 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs"
              >
                Simpan Profil Tinggi &amp; Target
              </button>
            </form>
          )}

          {bmiData && latestWeight ? (
            <div className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs text-zinc-400">BMI Saat Ini</div>
                  <div className="flex items-baseline gap-2.5 mt-0.5">
                    <span className="text-3xl font-extrabold text-zinc-100">
                      {bmiData.bmi}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${bmiData.meta.badgeBg}`}
                    >
                      {bmiData.meta.label}
                    </span>
                  </div>
                </div>
                {bmiData.deltaKg !== null && (
                  <div className="text-right text-xs">
                    <div className="text-zinc-500">vs Minggu Lalu</div>
                    <div
                      className={`font-bold ${
                        bmiData.deltaKg === 0
                          ? 'text-zinc-300'
                          : bmiData.deltaKg > 0
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {bmiData.deltaKg > 0 ? `+${bmiData.deltaKg}` : bmiData.deltaKg} kg
                    </div>
                  </div>
                )}
              </div>

              {/* BMI Spectrum Bar */}
              <div className="space-y-1.5">
                <div className="relative h-3 rounded-full overflow-hidden flex">
                  <div className="bg-sky-500/70 h-full" style={{ width: '26%' }} />
                  <div className="bg-emerald-500/80 h-full" style={{ width: '32%' }} />
                  <div className="bg-amber-400/80 h-full" style={{ width: '22%' }} />
                  <div className="bg-rose-500/80 h-full" style={{ width: '20%' }} />
                  <div
                    className="absolute top-0 bottom-0 w-1.5 bg-white shadow-md rounded-full"
                    style={{ left: `calc(${bmiData.meta.markerPercent}% - 3px)` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-zinc-500">
                  <span>Kurus &lt;18.5</span>
                  <span>Ideal 18.5–24.9</span>
                  <span>Berlebih 25–29.9</span>
                  <span>30+</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-xs text-zinc-300 flex items-center justify-between">
                <span>Rentang berat ideal untuk tinggi {bodyProfile.heightCm} cm:</span>
                <strong className="text-emerald-400">
                  {bmiData.idealMin} – {bmiData.idealMax} kg
                </strong>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-zinc-950/70 border border-zinc-800 text-center space-y-2">
              <Scale className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="text-xs text-zinc-400">
                Catat berat badan pertamamu untuk menghitung BMI otomatis.
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Weight Trend Chart & Weekly Scale Photo Gallery */}
        <div className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-zinc-100">
                Tren Berat &amp; Foto Timbangan Mingguan
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                {weighInStatus.due ? 'Jadwal timbang: Setiap hari Minggu' : weighInStatus.title}
              </p>
            </div>
            {!weighInStatus.due && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" /> Tercatat
              </span>
            )}
          </div>

          {/* Mini SVG Weight Trend Chart */}
          {chronoWeights.length >= 2 && (
            <div className="p-3 rounded-2xl bg-zinc-950/90 border border-zinc-800">
              {(() => {
                const vals = chronoWeights.map((w) => w.weightKg)
                const minV = Math.min(...vals) - 1
                const maxV = Math.max(...vals) + 1
                const width = 420
                const height = 115
                const padX = 32
                const padY = 20

                const pts = chronoWeights.map((w, idx) => {
                  const x =
                    padX +
                    (idx / Math.max(1, chronoWeights.length - 1)) * (width - padX * 2)
                  const y =
                    height -
                    padY -
                    ((w.weightKg - minV) / Math.max(0.5, maxV - minV)) *
                      (height - padY * 2)
                  const d = new Date(w.dateISO)
                  return {
                    ...w,
                    x,
                    y,
                    shortDate: `${d.getDate()}/${d.getMonth() + 1}`,
                  }
                })

                return (
                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-28 overflow-visible">
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                    />
                    {pts.map((p) => (
                      <g key={p.id}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="4"
                          fill="#38bdf8"
                          stroke="#09090b"
                          strokeWidth="2"
                        />
                        <text
                          x={p.x}
                          y={p.y - 8}
                          textAnchor="middle"
                          fill="#e4e4e7"
                          fontSize="10"
                          fontWeight="bold"
                        >
                          {p.weightKg}
                        </text>
                        <text
                          x={p.x}
                          y={height - 4}
                          textAnchor="middle"
                          fill="#71717a"
                          fontSize="9"
                        >
                          {p.shortDate}
                        </text>
                      </g>
                    ))}
                  </svg>
                )
              })()}
            </div>
          )}

          {/* Recent Weigh-in Log with Scale Photos */}
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {sortedWeights.length === 0 ? (
              <div className="p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 text-center text-xs text-zinc-500">
                Belum ada riwayat timbangan. Klik tombol <strong>Timbang</strong> untuk mencatat &amp; mengunggah foto timbanganmu.
              </div>
            ) : (
              sortedWeights.map((entry) => {
                const d = new Date(entry.dateISO)
                const dateStr = d.toLocaleDateString('id-ID', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/80"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {entry.photoDataUrl ? (
                        <button
                          type="button"
                          onClick={() => setZoomPhoto(entry)}
                          className="w-11 h-11 rounded-xl overflow-hidden border border-zinc-700 shrink-0 hover:opacity-85 transition"
                          title="Klik untuk perbesar foto timbangan"
                        >
                          <img
                            src={entry.photoDataUrl}
                            alt="Foto timbangan"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 text-zinc-600">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-zinc-100">
                          {entry.weightKg} kg{' '}
                          <span className="text-[11px] font-normal text-zinc-400">
                            • {dateStr}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {entry.note || (entry.photoDataUrl ? 'Foto timbangan tersimpan' : 'Tanpa foto')}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => onDeleteWeightEntry(entry.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400"
                      title="Hapus catatan berat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Modal: Record Weekly Weigh-in + Scale Photo */}
      {weighModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveWeight}
            className="w-full max-w-md p-5 rounded-t-3xl sm:rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-100">
                  Catat Timbangan &amp; Foto Mingguan
                </h3>
                <p className="text-xs text-zinc-400">
                  Paling akurat: pagi hari setelah bangun tidur
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeighModalOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Berat Badan Hari Ini (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="25"
                max="250"
                required
                value={inputWeight}
                onChange={(e) => setInputWeight(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xl font-extrabold text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Camera / File Upload for Scale Photo */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Foto Layar Timbangan (Opsional / Disarankan tiap Minggu)
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              {photoPreview ? (
                <div className="relative rounded-2xl overflow-hidden border border-emerald-500/40 h-44 bg-zinc-950">
                  <img
                    src={photoPreview}
                    alt="Preview timbangan"
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoPreview(undefined)}
                    className="absolute top-2 right-2 p-1.5 rounded-xl bg-black/70 text-zinc-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full py-5 rounded-2xl border border-dashed border-zinc-700 hover:border-emerald-500/60 bg-zinc-950/60 text-zinc-300 text-xs font-semibold flex flex-col items-center gap-1.5 transition"
                >
                  <Camera className="w-6 h-6 text-emerald-400" />
                  <span>Tap untuk Buka Kamera HP / Pilih Foto Timbangan</span>
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Catatan Singkat (opsional)
              </label>
              <input
                type="text"
                value={inputNote}
                onChange={(e) => setInputNote(e.target.value)}
                placeholder="Misal: Minggu pagi, kondisi perut kosong"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-sm transition"
            >
              Simpan Berat &amp; Update BMI
            </button>
          </form>
        </div>
      )}

      {/* Modal: Zoom Scale Photo */}
      {zoomPhoto && zoomPhoto.photoDataUrl && (
        <div
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-3xl bg-zinc-900 border border-zinc-800 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <div className="text-sm font-bold text-zinc-100">
                {zoomPhoto.weightKg} kg •{' '}
                {new Date(zoomPhoto.dateISO).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </div>
              <button
                onClick={() => setZoomPhoto(null)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={zoomPhoto.photoDataUrl}
              alt="Foto timbangan"
              className="w-full max-h-[70vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  )
}
