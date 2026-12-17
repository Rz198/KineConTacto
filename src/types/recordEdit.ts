import type { AffectedSide, PlanStatus } from './clinical'
import type { GoalStatus } from './treatment'

/** Límites de la edición de la ficha. Los usan el formulario y también el servidor (que valida de nuevo). */
export const RECORD_LIMITS = {
  diagnosisMax: 150,
  reasonMax: 500,
  referredByMax: 100,
  listItemMax: 200,
  backgroundMax: 12,
  precautionsMax: 12,
  planNameMax: 80,
  durationWeeks: { min: 1, max: 52 },
  frequencyPerWeek: { min: 1, max: 7 },
  justificationMin: 10,
  justificationMax: 500,
  goalTitleMax: 200,
  goalsMax: 10,
  emailMax: 254,
  phoneDigits: { min: 8, max: 15 },
} as const

/** Errores por campo. La clave es el nombre del campo (o "lista.n" para el elemento n de una lista). */
export type FieldErrors = Record<string, string>

/** Card "Ficha clínica — Antecedentes y diagnóstico". */
export interface ClinicalSectionInput {
  diagnosis: string
  reason: string
  referredBy: string
  affectedSide: AffectedSide
  /** Fecha ISO (AAAA-MM-DD) aproximada de inicio de los síntomas. */
  onsetDate: string
  background: string[]
  email: string
  phone: string
}

/** Card "Tratamiento vigente". Guardarla crea una versión nueva del plan: exige justificación. */
export interface TreatmentSectionInput {
  name: string
  status: PlanStatus
  startDate: string
  durationWeeks: number
  frequencyPerWeek: number
  /** Motivo del cambio (RF-K04): queda en el historial de versiones. */
  justification: string
}

/** Card "Seguridad — Precauciones y restricciones". */
export interface PrecautionsSectionInput {
  precautions: string[]
}

/** Una meta al guardar. Sin `id` es una meta nueva (el servidor le asigna el identificador). */
export interface GoalInput {
  id?: string
  title: string
  /** Fecha ISO (AAAA-MM-DD). */
  dueDate: string
  status: GoalStatus
  /** Avance entero de 0 a 100. */
  progress: number
}

/** Card "Objetivos terapéuticos": la lista completa tal como queda (agregadas, editadas y sin las eliminadas). */
export interface GoalsSectionInput {
  goals: GoalInput[]
}
