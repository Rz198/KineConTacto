import type { TreatmentPhase } from './phase'

export type GoalStatus = 'pendiente' | 'en-curso' | 'cumplida'

export const goalStatusLabels: Record<GoalStatus, string> = {
  pendiente: 'Pendiente',
  'en-curso': 'En progreso',
  cumplida: 'Cumplida',
}

export interface TreatmentGoal {
  id: string
  title: string
  /** Fecha ISO esperada de cumplimiento. */
  dueDate: string
  /** Avance 0–100. */
  progress: number
  status: GoalStatus
}

/** Resumen del tratamiento que ve el paciente en su inicio. Solo su propia información. */
export interface TreatmentSummary {
  /** Fase vigente (nombre, semanas, semana en curso y rutinas de la fase). Incluye el nombre del tratamiento. */
  phase: TreatmentPhase
  therapistName: string
  frequencyPerWeek: number
  /** Sesiones realizadas esta semana. */
  weeklyDone: number
  /** Sesiones prescritas para esta semana. */
  weeklyPrescribed: number
  /** Último registro de dolor (Escala Numérica de Rating, 0–10). */
  lastPain: { value: number; date: string } | null
  goals: TreatmentGoal[]
}
