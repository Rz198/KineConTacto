import { env } from '@/lib/env'
import type { PatientRecord } from '@/types/clinical'
import type {
  ClinicalSectionInput,
  GoalsSectionInput,
  PrecautionsSectionInput,
  TreatmentSectionInput,
} from '@/types/recordEdit'
import { http } from './http'

/**
 * Edición de la ficha clínica. Solo el kinesiólogo responsable puede guardar; el paciente recibe 403 y un paciente
 * ajeno, 404. Cada guardado responde con la ficha completa ya actualizada (con la fecha y el responsable del cambio).
 */

const base = (patientId: string) => `/patients/${encodeURIComponent(patientId)}`

export async function updateClinicalSection(patientId: string, input: ClinicalSectionInput): Promise<PatientRecord> {
  if (env.useMocks) {
    const { mockUpdateClinical } = await import('./mock/recordEdits')
    return mockUpdateClinical(patientId, input)
  }
  return http.put<PatientRecord>(`${base(patientId)}/clinical`, input)
}

/** Crea una versión nueva del plan: la anterior queda como "reemplazada" con la justificación indicada. */
export async function updateTreatmentSection(patientId: string, input: TreatmentSectionInput): Promise<PatientRecord> {
  if (env.useMocks) {
    const { mockUpdateTreatment } = await import('./mock/recordEdits')
    return mockUpdateTreatment(patientId, input)
  }
  return http.put<PatientRecord>(`${base(patientId)}/treatment`, input)
}

export async function updatePrecautionsSection(patientId: string, input: PrecautionsSectionInput): Promise<PatientRecord> {
  if (env.useMocks) {
    const { mockUpdatePrecautions } = await import('./mock/recordEdits')
    return mockUpdatePrecautions(patientId, input)
  }
  return http.put<PatientRecord>(`${base(patientId)}/precautions`, input)
}

export async function updateGoalsSection(patientId: string, input: GoalsSectionInput): Promise<PatientRecord> {
  if (env.useMocks) {
    const { mockUpdateGoals } = await import('./mock/recordEdits')
    return mockUpdateGoals(patientId, input)
  }
  return http.put<PatientRecord>(`${base(patientId)}/goals`, input)
}
