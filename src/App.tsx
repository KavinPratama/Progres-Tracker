import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  CalendarDays,
  Download,
  Dumbbell,
  LayoutDashboard,
  PlayCircle,
  Smartphone,
  X,
} from 'lucide-react'
import { DEFAULT_EXERCISES, DEFAULT_WEEKLY_PLAN } from './data/exercises'
import type {
  BodyProfile,
  DayKey,
  ExerciseDefinition,
  SkippedDayRecord,
  WeightEntry,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from './types/gym'
import { generateDemoLogs, generateDemoWeightEntries } from './utils/demoData'
import { ActiveWorkoutView } from './components/ActiveWorkoutView'
import { DashboardView } from './components/DashboardView'
import { HomeTodayView } from './components/HomeTodayView'
import { PlanManagerView } from './components/PlanManagerView'
import { ProgressAnalyticsView } from './components/ProgressAnalyticsView'

type NavTab = 'dashboard' | 'home' | 'plan' | 'progress'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const STORAGE_KEYS = {
  plans: 'gympulse_weekly_plans_v1',
  customExercises: 'gympulse_custom_exercises_v1',
  logs: 'gympulse_session_logs_v1',
  skipped: 'gympulse_skipped_days_v1',
  bodyProfile: 'gympulse_body_profile_v1',
  weights: 'gympulse_weight_entries_v1',
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard')
  const [plans, setPlans] = useState<WorkoutDayPlan[]>(() =>
    loadJSON(STORAGE_KEYS.plans, DEFAULT_WEEKLY_PLAN)
  )
  const [customExercises, setCustomExercises] = useState<ExerciseDefinition[]>(() =>
    loadJSON(STORAGE_KEYS.customExercises, [])
  )
  const [logs, setLogs] = useState<WorkoutSessionLog[]>(() =>
    loadJSON(STORAGE_KEYS.logs, [])
  )
  const [skippedDays, setSkippedDays] = useState<SkippedDayRecord[]>(() =>
    loadJSON(STORAGE_KEYS.skipped, [])
  )
  const [bodyProfile, setBodyProfile] = useState<BodyProfile>(() =>
    loadJSON(STORAGE_KEYS.bodyProfile, { heightCm: 170 })
  )
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>(() =>
    loadJSON(STORAGE_KEYS.weights, [])
  )

  const [activeWorkoutDay, setActiveWorkoutDay] = useState<DayKey | null>(null)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  )
  const [installHelpOpen, setInstallHelpOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.plans, JSON.stringify(plans))
  }, [plans])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.customExercises, JSON.stringify(customExercises))
  }, [customExercises])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs))
  }, [logs])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.skipped, JSON.stringify(skippedDays))
  }, [skippedDays])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.bodyProfile, JSON.stringify(bodyProfile))
  }, [bodyProfile])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.weights, JSON.stringify(weightEntries))
  }, [weightEntries])

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const fullCatalog = useMemo(
    () => [...DEFAULT_EXERCISES, ...customExercises],
    [customExercises]
  )

  const handleUpdatePlan = (updatedDay: WorkoutDayPlan) => {
    setPlans((prev) =>
      prev.map((p) => (p.dayKey === updatedDay.dayKey ? updatedDay : p))
    )
  }

  const handleCreateCustomExercise = (newDef: ExerciseDefinition) => {
    setCustomExercises((prev) => [...prev, newDef])
  }

  const handleFinishSession = (newSession: WorkoutSessionLog) => {
    setLogs((prev) => [newSession, ...prev])
    setActiveWorkoutDay(null)
    setActiveTab('progress')
  }

  const handleRecordSkipToday = (
    dayKey: DayKey,
    splitName: string,
    reason: string
  ) => {
    setSkippedDays((prev) => [
      {
        dateISO: new Date().toISOString(),
        dayKey,
        splitName,
        reason,
      },
      ...prev,
    ])
  }

  const handleLoadDemo = () => {
    setLogs(generateDemoLogs())
    setWeightEntries(generateDemoWeightEntries())
  }

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt()
      setInstallPrompt(null)
    } else {
      setInstallHelpOpen(true)
    }
  }

  const activeSessionPlan = activeWorkoutDay
    ? plans.find((p) => p.dayKey === activeWorkoutDay) ?? null
    : null

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-24 md:pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur-md border-b border-zinc-900">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center">
              <Dumbbell className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-zinc-100">
                GymPulse
              </span>
              <span className="hidden lg:inline-block ml-2 text-[11px] px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
                Smart Hypertrophy &amp; BMI Tracker
              </span>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          {!activeSessionPlan && (
            <nav className="hidden md:flex items-center gap-1 bg-zinc-900 p-1 rounded-2xl border border-zinc-800">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'dashboard'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" /> Dashboard
              </button>
              <button
                onClick={() => setActiveTab('home')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'home'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <PlayCircle className="w-3.5 h-3.5" /> Latihan
              </button>
              <button
                onClick={() => setActiveTab('plan')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'plan'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" /> Menu &amp; Jadwal
              </button>
              <button
                onClick={() => setActiveTab('progress')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'progress'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" /> Progres
              </button>
            </nav>
          )}

          <button
            onClick={handleInstallClick}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-emerald-300 transition flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 pt-5">
        {activeSessionPlan ? (
          <ActiveWorkoutView
            dayPlan={activeSessionPlan}
            allPlans={plans}
            catalog={fullCatalog}
            logs={logs}
            onFinishSession={handleFinishSession}
            onCancelSession={() => setActiveWorkoutDay(null)}
            onCreateCustomExercise={handleCreateCustomExercise}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardView
            plans={plans}
            logs={logs}
            bodyProfile={bodyProfile}
            weightEntries={weightEntries}
            onUpdateBodyProfile={setBodyProfile}
            onAddWeightEntry={(entry) => setWeightEntries((prev) => [entry, ...prev])}
            onDeleteWeightEntry={(id) =>
              setWeightEntries((prev) => prev.filter((w) => w.id !== id))
            }
            onStartWorkout={(dk) => setActiveWorkoutDay(dk)}
            onGoToWorkoutTab={() => setActiveTab('home')}
            onLoadDemoData={handleLoadDemo}
          />
        ) : activeTab === 'home' ? (
          <HomeTodayView
            plans={plans}
            catalog={fullCatalog}
            logs={logs}
            skippedDays={skippedDays}
            onStartWorkout={(dk) => setActiveWorkoutDay(dk)}
            onOpenPlanEditor={() => setActiveTab('plan')}
            onRecordSkipToday={handleRecordSkipToday}
            onLoadDemoData={handleLoadDemo}
          />
        ) : activeTab === 'plan' ? (
          <PlanManagerView
            plans={plans}
            catalog={fullCatalog}
            onUpdatePlan={handleUpdatePlan}
            onResetDefaultPlans={() => setPlans(DEFAULT_WEEKLY_PLAN)}
            onCreateCustomExercise={handleCreateCustomExercise}
            onStartWorkoutForDay={(dk) => setActiveWorkoutDay(dk)}
          />
        ) : (
          <ProgressAnalyticsView
            logs={logs}
            catalog={fullCatalog}
            onDeleteLog={(id) => setLogs((prev) => prev.filter((l) => l.id !== id))}
            onLoadDemoData={handleLoadDemo}
            onClearAllLogs={() => setLogs([])}
            onImportBackup={(imported) => setLogs(imported)}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (4 Tabs) */}
      {!activeSessionPlan && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-zinc-950/95 backdrop-blur-md border-t border-zinc-800 px-2 py-2">
          <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`py-2 rounded-2xl flex flex-col items-center gap-1 text-[10px] font-bold transition ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard</span>
            </button>
            <button
              onClick={() => setActiveTab('home')}
              className={`py-2 rounded-2xl flex flex-col items-center gap-1 text-[10px] font-bold transition ${
                activeTab === 'home'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              <span>Latihan</span>
            </button>
            <button
              onClick={() => setActiveTab('plan')}
              className={`py-2 rounded-2xl flex flex-col items-center gap-1 text-[10px] font-bold transition ${
                activeTab === 'plan'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span>Jadwal</span>
            </button>
            <button
              onClick={() => setActiveTab('progress')}
              className={`py-2 rounded-2xl flex flex-col items-center gap-1 text-[10px] font-bold transition ${
                activeTab === 'progress'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Progres</span>
            </button>
          </div>
        </nav>
      )}

      {/* PWA Installation Guide Modal */}
      {installHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md p-5 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-zinc-100">
                  Cara Download / Install di HP &amp; PC
                </h3>
              </div>
              <button
                onClick={() => setInstallHelpOpen(false)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="font-bold text-emerald-400 mb-1">📱 Android (Chrome)</div>
                Buka link aplikasi ini di Chrome → tap titik tiga di kanan atas → pilih{' '}
                <strong>"Install App" / "Tambahkan ke Layar Utama"</strong>.
              </div>
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="font-bold text-sky-400 mb-1">🍎 iPhone (Safari)</div>
                Buka di Safari → tap ikon <strong>Share</strong> di bawah → pilih{' '}
                <strong>"Add to Home Screen"</strong>.
              </div>
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
                <div className="font-bold text-zinc-100 mb-1">💻 PC / Laptop (Chrome / Edge)</div>
                Klik ikon <strong>Install</strong> di sebelah kanan address bar browser.
              </div>
            </div>

            <button
              onClick={() => setInstallHelpOpen(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs"
            >
              Siap, Mengerti!
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
