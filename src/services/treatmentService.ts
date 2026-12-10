import { env } from '@/lib/env'
import type { TreatmentSummary } from '@/types/treatment'
import { http } from './http'

/** Resumen del tratamiento del paciente autenticado (solo su propia información). */
export async function getTreatmentSummary(): Promise<TreatmentSummary> {
  if (env.useMocks) {
    const { mockGetTreatmentSummary } = await import('./mock/treatment')
    return mockGetTreatmentSummary()
  }
  return http.get<TreatmentSummary>('/me/treatment-summary')
}
