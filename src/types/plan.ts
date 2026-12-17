import type { AffectedSide, PlanStatus } from './clinical'
import type { PatientConsent } from './exerciseLibrary'
import type { ExerciseRegion, ExerciseVisibility } from './exerciseLibrary'

// ── Catálogo de ejercicios ─────────────────────────────────────────────────────

export type ExerciseCategory = 'movilidad' | 'fortalecimiento' | 'control-escapular' | 'personalizado'

export const exerciseCategoryLabels: Record<ExerciseCategory, string> = {
  movilidad: 'Movilidad',
  fortalecimiento: 'Fortalecimiento',
  'control-escapular': 'Control escapular',
  personalizado: 'Video propio',
}

export type ExerciseIntensity = 'baja' | 'media' | 'alta'

export const exerciseIntensityLabels: Record<ExerciseIntensity, string> = {
  baja: 'Intensidad baja',
  media: 'Intensidad media',
  alta: 'Intensidad alta',
}

/** Etapa del tratamiento para la que suele indicarse un ejercicio. */
export type TreatmentStage = 'inicial' | 'fortalecimiento'

export const treatmentStageLabels: Record<TreatmentStage, string> = {
  inicial: 'fase inicial',
  fortalecimiento: 'fase de fortalecimiento',
}

/** Video de una persona real haciendo el ejercicio correctamente (material de referencia). */
export interface DemoVideo {
  src: string
  poster?: string
}

/** Por qué se sugiere un ejercicio para este paciente. Solo reglas simples y explícitas, nunca una indicación clínica. */
export interface ExerciseRecommendation {
  /** 1 = el más sugerido. */
  rank: number
  reasons: string[]
}

/** De dónde viene un ejercicio del catálogo: del sistema o subido por el kinesiólogo autenticado. */
export type ExerciseOrigin = 'base' | 'propio'

export interface CatalogExercise {
  /** En los ejercicios del sistema es el mismo identificador que usa el seguimiento por cámara del paciente. */
  id: string
  origin: ExerciseOrigin
  name: string
  summary: string
  category: ExerciseCategory
  /** Los videos propios no declaran intensidad. */
  intensity: ExerciseIntensity | null
  stages: TreatmentStage[]
  /** Con falso, el paciente solo ve el video (sin cámara ni evaluación automática). */
  supportsAiTracking: boolean
  /** Solo en ejercicios propios. */
  region?: ExerciseRegion
  precautions?: string
  visibility?: ExerciseVisibility
  patientId?: string | null
  /** Pasos para hacerlo bien (acompañan al video para quien no puede verlo). */
  instructions: string[]
  /** Unidad de la meta del movimiento; null si el ejercicio no tiene seguimiento por cámara. */
  unit: '°' | 'cm' | null
  /** Valores con los que se agrega al plan. */
  defaults: { sets: number; reps: number; daysPerWeek: number; target: number }
  demoVideo?: DemoVideo
  /** Presente solo si el ejercicio se sugiere para este paciente. */
  recommendation?: ExerciseRecommendation
}

export interface ExerciseCatalog {
  exercises: CatalogExercise[]
}


// ── Plan terapéutico ───────────────────────────────────────────────────────────

/** Un ejercicio indicado dentro del plan, con su dosificación. */
export interface PlanExerciseItem {
  /** Ejercicio del sistema o propio del kinesiólogo. */
  exerciseId: string
  sets: number
  reps: number
  daysPerWeek: number
  /** Meta del movimiento en la unidad del ejercicio (0 si el ejercicio no tiene seguimiento por cámara). */
  target: number
}

export interface PlanDetail {
  name: string
  objective: string
  /** Fecha ISO (AAAA-MM-DD). */
  startDate: string
  /** Estructura fija del tratamiento (RF del informe: 10 sesiones). */
  totalSessions: number
  status: PlanStatus
  version: number
  /** Duración indicada por el kinesiólogo (semanas); si falta, se deduce de las sesiones y la frecuencia. */
  durationWeeks?: number
  items: PlanExerciseItem[]
}

/** Lo que necesita la pantalla del plan: contexto clínico + el plan vigente (o nada si aún no existe). */
export interface PlanEditorData {
  patientId: string
  patientName: string
  affectedSide: AffectedSide
  precautions: string[]
  /** Consentimiento informado digital del paciente. */
  consent: PatientConsent
  /** Último dolor registrado (EVA 0–10); null si nunca lo registró. */
  lastPain: number | null
  plan: PlanDetail | null
}

/** Lo que se envía al guardar. La versión y el estado los decide el servidor. */
export interface SavePlanInput {
  name: string
  objective: string
  startDate: string
  items: PlanExerciseItem[]
}

// ── Límites de dosificación (los usa el formulario y también el servidor simulado) ──

export const PLAN_LIMITS = {
  nameMax: 80,
  objectiveMax: 300,
  maxExercises: 8,
  sets: { min: 1, max: 6 },
  reps: { min: 1, max: 30 },
  daysPerWeek: { min: 1, max: 7 },
} as const

/** Rango razonable de la meta según la unidad del ejercicio. */
export function targetRange(unit: '°' | 'cm'): { min: number; max: number } {
  return unit === '°' ? { min: 5, max: 180 } : { min: 1, max: 20 }
}
