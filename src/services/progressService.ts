import { env } from '@/lib/env'
import type { ConsultationInput, ConsultationReceipt, ProgressOverview } from '@/types/progress'
import { http } from './http'

/** Progreso del paciente autenticado (solo su propia información). */
export async function getProgressOverview(): Promise<ProgressOverview> {
  if (env.useMocks) {
    const { mockGetProgressOverview } = await import('./mock/progress')
    return mockGetProgressOverview()
  }
  // TODO: conectar con API
  return http.get<ProgressOverview>('/me/progress')
}

/** Marca o desmarca un día futuro de esta semana como «día planeado» (ayuda opcional para organizarse). */
export async function setPlannedDay(date: string, planned: boolean): Promise<void> {
  if (env.useMocks) {
    const { mockSetPlannedDay } = await import('./mock/progress')
    return mockSetPlannedDay(date, planned)
  }
  // TODO: conectar con API
  await http.put<void>(`/me/progress/planned-days/${encodeURIComponent(date)}`, { planned })
}

/** Duda o reporte de molestia dirigido al kinesiólogo del paciente. */
export async function sendConsultation(input: ConsultationInput): Promise<ConsultationReceipt> {
  if (env.useMocks) {
    const { mockSendConsultation } = await import('./mock/progress')
    return mockSendConsultation(input)
  }
  // TODO: conectar con API
  return http.post<ConsultationReceipt>('/me/consultations', input)
}
