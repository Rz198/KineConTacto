import { env } from '@/lib/env'
import type { ExerciseCatalog, PlanDetail, PlanEditorData, SavePlanInput } from '@/types/plan'
import { http } from './http'

/** Plan terapéutico vigente de un paciente, con el contexto clínico que necesita el editor. */
export async function getPlanEditor(patientId: string): Promise<PlanEditorData> {
  if (env.useMocks) {
    const { mockGetPlanEditor } = await import('./mock/plans')
    return mockGetPlanEditor(patientId)
  }
  return http.get<PlanEditorData>(`/patients/${encodeURIComponent(patientId)}/plan`)
}

/** Catálogo de ejercicios; los que se sugieren para este paciente vienen con `recommendation`. */
export async function getExerciseCatalog(patientId: string): Promise<ExerciseCatalog> {
  if (env.useMocks) {
    const { mockGetExerciseCatalog } = await import('./mock/plans')
    return mockGetExerciseCatalog(patientId)
  }
  return http.get<ExerciseCatalog>(`/patients/${encodeURIComponent(patientId)}/exercise-catalog`)
}

/** Guarda el plan como una versión nueva. El servidor asigna la versión y vuelve a validar todo. */
export async function savePlan(patientId: string, input: SavePlanInput): Promise<PlanDetail> {
  if (env.useMocks) {
    const { mockSavePlan } = await import('./mock/plans')
    return mockSavePlan(patientId, input)
  }
  return http.put<PlanDetail>(`/patients/${encodeURIComponent(patientId)}/plan`, input)
}
