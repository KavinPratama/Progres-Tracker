import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Info,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { MUSCLE_LABELS, PATTERN_LABELS } from '../data/exercises'
import type {
  ExerciseDefinition,
  MovementPattern,
  MuscleGroup,
  WorkoutDayPlan,
} from '../types/gym'
import { evaluateCandidateExercise } from '../utils/scienceEngine'

interface ExercisePickerModalProps {
  isOpen: boolean
  onClose: () => void
  dayPlan: WorkoutDayPlan
  allPlans: WorkoutDayPlan[]
  catalog: ExerciseDefinition[]
  onAddExercise: (exercise: ExerciseDefinition, sets: number) => void
  onSwapExercise: (oldExerciseId: string, newExercise: ExerciseDefinition, sets: number) => void
  onCreateCustomExercise: (newDef: ExerciseDefinition) => void
}

const MUSCLE_FILTERS: ('all' | MuscleGroup)[] = [
  'all',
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

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  isOpen,
  onClose,
  dayPlan,
  allPlans,
  catalog,
  onAddExercise,
  onSwapExercise,
  onCreateCustomExercise,
}) => {
  const [search, setSearch] = useState('')
  const [muscleFilter, setMuscleFilter] = useState<'all' | MuscleGroup>('all')
  const [selectedCandidate, setSelectedCandidate] = useState<ExerciseDefinition | null>(null)
  const [candidateSets, setCandidateSets] = useState<number>(3)
  const [tab, setTab] = useState<'catalog' | 'custom'>('catalog')
  const [expandedInfoId, setExpandedInfoId] = useState<string | null>(null)

  // Custom exercise form state
  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('chest')
  const [customPattern, setCustomPattern] = useState<MovementPattern>('horizontal_chest_press')
  const [customEquipment, setCustomEquipment] =
    useState<ExerciseDefinition['equipment']>('Machine')
  const [customWeight, setCustomWeight] = useState(30)

  // Evaluate and sort: Safe first -> Warning/Overlap second -> Already added last
  const sortedExercises = useMemo(() => {
    const filtered = catalog.filter((ex) => {
      if (muscleFilter !== 'all' && ex.primaryMuscle !== muscleFilter) return false
      if (
        search.trim() &&
        !ex.name.toLowerCase().includes(search.toLowerCase()) &&
        !ex.subTarget.toLowerCase().includes(search.toLowerCase()) &&
        !MUSCLE_LABELS[ex.primaryMuscle].toLowerCase().includes(search.toLowerCase())
      ) {
        return false
      }
      return true
    })

    const evaluated = filtered.map((ex) => ({
      ex,
      check: evaluateCandidateExercise(dayPlan, allPlans, ex, ex.defaultSets, catalog),
    }))

    const rank = (item: (typeof evaluated)[number]) => {
      if (item.check.alreadyExists) return 3
      if (item.check.severity === 'safe') return 0
      if (item.check.severity === 'warning') return 1
      return 2
    }

    return evaluated.sort((a, b) => rank(a) - rank(b))
  }, [catalog, muscleFilter, search, dayPlan, allPlans])

  const activeEvaluation = useMemo(() => {
    if (!selectedCandidate) return null
    return evaluateCandidateExercise(
      dayPlan,
      allPlans,
      selectedCandidate,
      candidateSets,
      catalog
    )
  }, [selectedCandidate, candidateSets, dayPlan, allPlans, catalog])

  if (!isOpen) return null

  const handleSelectFromList = (ex: ExerciseDefinition) => {
    const evalResult = evaluateCandidateExercise(
      dayPlan,
      allPlans,
      ex,
      ex.defaultSets,
      catalog
    )
    if (evalResult.alreadyExists) return

    if (evalResult.severity === 'safe') {
      onAddExercise(ex, ex.defaultSets)
      onClose()
    } else {
      setSelectedCandidate(ex)
      setCandidateSets(ex.defaultSets)
    }
  }

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault()
    if (!customName.trim()) return
    const id = `custom-${Date.now()}`
    const newDef: ExerciseDefinition = {
      id,
      name: customName.trim(),
      primaryMuscle: customMuscle,
      secondaryMuscles: [],
      subTarget: PATTERN_LABELS[customPattern].split(' (')[0],
      movementPattern: customPattern,
      equipment: customEquipment,
      defaultSets: 3,
      repMin: 8,
      repMax: 12,
      defaultWeightKg: customWeight,
      restSeconds: 90,
      scienceNote: 'Gerakan custom buatanmu sendiri.',
      isCustom: true,
    }
    onCreateCustomExercise(newDef)
    setCustomName('')
    setTab('catalog')
    handleSelectFromList(newDef)
  }

  const safeItems = sortedExercises.filter(
    (i) => !i.check.alreadyExists && i.check.severity === 'safe'
  )
  const cautionItems = sortedExercises.filter(
    (i) => !i.check.alreadyExists && i.check.severity !== 'safe'
  )
  const existingItems = sortedExercises.filter((i) => i.check.alreadyExists)

  const renderCompactRow = (item: (typeof sortedExercises)[number]) => {
    const { ex, check } = item
    const isExpanded = expandedInfoId === ex.id

    return (
      <div
        key={ex.id}
        className={`rounded-2xl border transition ${
          check.alreadyExists
            ? 'bg-zinc-900/30 border-zinc-800/50 opacity-50'
            : 'bg-zinc-950/70 border-zinc-800/90 hover:border-zinc-700'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm text-zinc-100 truncate">
                {ex.name}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setExpandedInfoId(isExpanded ? null : ex.id)
                }}
                className="p-0.5 text-zinc-500 hover:text-zinc-300 shrink-0"
                title="Lihat info singkat"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5 truncate">
              <span>{ex.equipment}</span>
              <span>•</span>
              <span className="truncate">{ex.subTarget}</span>
            </div>
          </div>

          {/* Right compact action */}
          {check.alreadyExists ? (
            <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 px-2.5 py-1">
              <Check className="w-3.5 h-3.5 text-emerald-500" /> Ada
            </span>
          ) : check.severity === 'safe' ? (
            <button
              type="button"
              onClick={() => handleSelectFromList(ex)}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold transition flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectFromList(ex)}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-semibold transition flex items-center gap-1"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {check.overlappingExercises.length > 0 ? 'Pola Sama' : 'Set Penuh'}
            </button>
          )}
        </div>

        {isExpanded && (
          <div className="px-3.5 pb-3 pt-1 border-t border-zinc-800/70 text-xs text-zinc-400 leading-relaxed">
            {ex.scienceNote}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden">
        {/* Compact Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800">
          <div>
            <h3 className="text-base font-bold text-zinc-100">
              Tambah Gerakan • {dayPlan.splitName}
            </h3>
            <p className="text-[11px] text-zinc-400">
              Pilih gerakan yang cocok — sistem otomatis cegah otot dobel
            </p>
          </div>
          <button
            onClick={() => {
              setSelectedCandidate(null)
              onClose()
            }}
            className="p-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* VIEW 1: COMPACT OVER-STIMULUS CONFIRMATION */}
        {selectedCandidate && activeEvaluation ? (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Otot &amp; Sudut Sudah Terlatih!</span>
              </div>
              <p className="text-xs text-zinc-200 leading-relaxed">
                {activeEvaluation.overlappingExercises.length > 0 ? (
                  <>
                    Menu ini sudah punya{' '}
                    <strong>
                      {activeEvaluation.overlappingExercises.map((e) => e.name).join(' & ')}
                    </strong>{' '}
                    yang melatih bagian otot yang sama dengan{' '}
                    <strong>{selectedCandidate.name}</strong> ({selectedCandidate.subTarget}).
                  </>
                ) : (
                  <>
                    Total set{' '}
                    <strong>{MUSCLE_LABELS[selectedCandidate.primaryMuscle]}</strong> akan jadi{' '}
                    <strong>{activeEvaluation.projectedSessionDirectSets} set</strong> di satu sesi
                    (batas ideal 6–8 set biar nggak *over-stimulus*).
                  </>
                )}
              </p>
            </div>

            {/* Option 1: Swap cleanly */}
            {activeEvaluation.overlappingExercises.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  Disarankan: Tukar Saja (Kalau Alat Penuh / Mau Variasi)
                </div>
                {activeEvaluation.overlappingExercises.map((existing) => (
                  <button
                    key={existing.id}
                    onClick={() => {
                      onSwapExercise(existing.id, selectedCandidate, candidateSets)
                      setSelectedCandidate(null)
                      onClose()
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition flex items-center justify-center gap-2"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    Ganti {existing.name} → {selectedCandidate.name}
                  </button>
                ))}
              </div>
            )}

            {/* Option 2: Safe Alternative Angles */}
            {activeEvaluation.alternativeSuggestions.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" /> Atau Pilih Sudut Lain yang Aman
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeEvaluation.alternativeSuggestions.map((alt) => (
                    <button
                      key={alt.id}
                      onClick={() => {
                        setSelectedCandidate(null)
                        handleSelectFromList(alt)
                      }}
                      className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium text-sky-300 transition"
                    >
                      + {alt.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Option 3: Override / Back */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800">
              <button
                onClick={() => setSelectedCandidate(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold"
              >
                Kembali
              </button>
              <button
                onClick={() => {
                  onAddExercise(selectedCandidate, candidateSets)
                  setSelectedCandidate(null)
                  onClose()
                }}
                className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-amber-500/40 text-amber-300 text-xs font-semibold"
              >
                Tetap Tambah ({candidateSets} Set)
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Search + Simple Tab Switch */}
            <div className="px-4 pt-3 pb-2 space-y-2.5 border-b border-zinc-800/70">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setTab('catalog')
                      setSearch(e.target.value)
                    }}
                    placeholder="Cari gerakan..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setTab(tab === 'custom' ? 'catalog' : 'custom')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition ${
                    tab === 'custom'
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {tab === 'custom' ? '← Katalog' : '+ Custom'}
                </button>
              </div>

              {tab === 'catalog' && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {MUSCLE_FILTERS.map((m) => (
                    <button
                      key={m}
                      onClick={() => setMuscleFilter(m)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition ${
                        muscleFilter === m
                          ? 'bg-zinc-100 text-zinc-950 font-bold'
                          : 'bg-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {m === 'all' ? 'Semua' : MUSCLE_LABELS[m].split(' ')[0]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {tab === 'custom' ? (
              <form onSubmit={handleCreateCustom} className="p-4 overflow-y-auto space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Nama Gerakan
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Contoh: Hammer Strength Decline Press"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Otot Utama
                    </label>
                    <select
                      value={customMuscle}
                      onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                    >
                      {(Object.keys(MUSCLE_LABELS) as MuscleGroup[]).map((m) => (
                        <option key={m} value={m}>
                          {MUSCLE_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Alat
                    </label>
                    <select
                      value={customEquipment}
                      onChange={(e) =>
                        setCustomEquipment(e.target.value as ExerciseDefinition['equipment'])
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                    >
                      <option value="Machine">Machine</option>
                      <option value="Barbell">Barbell</option>
                      <option value="Dumbbell">Dumbbell</option>
                      <option value="Cable">Cable</option>
                      <option value="Bodyweight">Bodyweight</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Pola Gerakan
                    </label>
                    <select
                      value={customPattern}
                      onChange={(e) => setCustomPattern(e.target.value as MovementPattern)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                    >
                      {(Object.keys(PATTERN_LABELS) as MovementPattern[]).map((p) => (
                        <option key={p} value={p}>
                          {PATTERN_LABELS[p].split(' (')[0]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      Beban Awal (kg)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={customWeight}
                      onChange={(e) => setCustomWeight(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-100"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition"
                >
                  Simpan &amp; Tambahkan
                </button>
              </form>
            ) : (
              /* Clean Grouped List */
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
                {safeItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 px-1">
                      Aman &amp; Cocok Ditambah ({safeItems.length})
                    </div>
                    {safeItems.map(renderCompactRow)}
                  </div>
                )}

                {cautionItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400/90 px-1">
                      Pola Serupa — Cocok Untuk Tukar Gerakan ({cautionItems.length})
                    </div>
                    {cautionItems.map(renderCompactRow)}
                  </div>
                )}

                {existingItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 px-1">
                      Sudah Ada di Menu ({existingItems.length})
                    </div>
                    {existingItems.map(renderCompactRow)}
                  </div>
                )}

                {sortedExercises.length === 0 && (
                  <div className="py-8 text-center text-xs text-zinc-500">
                    Gerakan tidak ditemukan. Klik <strong>+ Custom</strong> di atas untuk membuat sendiri.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
