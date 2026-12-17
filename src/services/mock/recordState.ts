import type { AffectedSide, AuditStamp, PlanVersionEntry, RecordSection } from '@/types/clinical'
import type { TreatmentGoal } from '@/types/treatment'

/**
 * SOLO DATOS SIMULADOS. Cambios que el kinesiólogo hace en la ficha durante esta visita.
 * Viven en memoria (se pierden al recargar). Es la fuente de verdad de lo editado: la ficha, la lista de pacientes,
 * la rutina y el resumen del paciente leen de aquí, igual que lo harían de la base de datos.
 * No importa nada de las fichas para evitar dependencias circulares.
 */

export interface EditedClinical {
  diagnosis: string
  reason: string
  referredBy: string
  affectedSide: AffectedSide
  onsetDate: string
  background: string[]
  email: string
  phone: string
}

export interface RecordEdits {
  clinical?: EditedClinical
  precautions?: string[]
  goals?: TreatmentGoal[]
  audit: Partial<Record<RecordSection, AuditStamp>>
  /** Versiones anteriores del plan, la más reciente primero. */
  history: PlanVersionEntry[]
}

const edits = new Map<string, RecordEdits>()

export function getRecordEdits(patientId: string): RecordEdits | undefined {
  return edits.get(patientId)
}

/** Aplica un cambio sobre lo editado de un paciente (lo crea si es la primera vez). */
export function updateRecordEdits(patientId: string, change: (current: RecordEdits) => RecordEdits): RecordEdits {
  const next = change(edits.get(patientId) ?? { audit: {}, history: [] })
  edits.set(patientId, next)
  return next
}

/** Solo para pruebas: vuelve al estado inicial. */
export function resetRecordEdits(): void {
  edits.clear()
}
