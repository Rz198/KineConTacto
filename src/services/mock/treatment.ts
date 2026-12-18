import { isoToday } from '@/lib/format'
import type { TreatmentSummary } from '@/types/treatment'
import { ApiError } from '../http'
import { getMockPatientRecord } from './patientRecords'
import { assertMockSession } from './session'
import { buildPhase, completedDatesOf } from './planPhase'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** El paciente de prueba (cuenta paciente@kinecontacto.demo) es PAC-001. */
const DEMO_PATIENT_ID = 'PAC-001'

/**
 * Simula GET /me/treatment-summary.
 * Sale de la misma ficha clínica que ve el kinesiólogo: lo que el paciente ve en su inicio
 * y lo que ve su kinesiólogo en la ficha siempre coinciden.
 */
export async function mockGetTreatmentSummary(): Promise<TreatmentSummary> {
  await delay(500)
  assertMockSession()
  const record = getMockPatientRecord(DEMO_PATIENT_ID)
  if (!record || !record.plan) throw new ApiError('No encontramos tu tratamiento.', 404)

  const { plan, indicators } = record
  return {
    phase: buildPhase(plan, isoToday(), completedDatesOf(record.sessions)),
    therapistName: plan.responsible,
    frequencyPerWeek: plan.frequencyPerWeek,
    weeklyDone: indicators.weeklyDone,
    weeklyPrescribed: indicators.weeklyPrescribed,
    lastPain: indicators.lastPain,
    goals: record.goals,
  }
}
