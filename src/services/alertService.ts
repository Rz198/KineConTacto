import { env } from '@/lib/env'
import type { AlertActionInput, AlertFilters, AlertSummary, ClinicalAlert, FollowUpReminder } from '@/types/alert'
import { http } from './http'

/** Alertas y seguimiento del kinesiólogo. Solo de sus pacientes; cada acción queda registrada y no se borra. */

export async function listAlerts(filters: AlertFilters): Promise<ClinicalAlert[]> {
  if (env.useMocks) {
    const { mockListAlerts } = await import('./mock/alerts')
    return mockListAlerts(filters)
  }
  // TODO: conectar con API
  const query = new URLSearchParams({ group: filters.group, status: filters.status, type: filters.type, q: filters.search })
  return http.get<ClinicalAlert[]>(`/alerts?${query.toString()}`)
}

export async function getAlert(alertId: string): Promise<ClinicalAlert> {
  if (env.useMocks) {
    const { mockGetAlert } = await import('./mock/alerts')
    return mockGetAlert(alertId)
  }
  // TODO: conectar con API
  return http.get<ClinicalAlert>(`/alerts/${encodeURIComponent(alertId)}`)
}

/** Registra que el kinesiólogo abrió la alerta (pendiente → revisada). */
export async function openAlert(alertId: string): Promise<ClinicalAlert> {
  if (env.useMocks) {
    const { mockOpenAlert } = await import('./mock/alerts')
    return mockOpenAlert(alertId)
  }
  // TODO: conectar con API
  return http.post<ClinicalAlert>(`/alerts/${encodeURIComponent(alertId)}/open`, {})
}

/** Documenta (mensaje, control, derivación, nota) o cambia el estado (posponer, escalar, resolver) con su motivo. */
export async function registerAlertAction(alertId: string, input: AlertActionInput): Promise<ClinicalAlert> {
  if (env.useMocks) {
    const { mockRegisterAlertAction } = await import('./mock/alerts')
    return mockRegisterAlertAction(alertId, input)
  }
  // TODO: conectar con API — en una sola transacción: acción + cambio de estado + mensaje al chat + auditoría
  return http.post<ClinicalAlert>(`/alerts/${encodeURIComponent(alertId)}/actions`, input)
}

export async function getAlertSummary(): Promise<AlertSummary> {
  if (env.useMocks) {
    const { mockGetAlertSummary } = await import('./mock/alerts')
    return mockGetAlertSummary()
  }
  // TODO: conectar con API
  return http.get<AlertSummary>('/alerts/summary')
}

/** Recordatorios automáticos que el sistema envió a los pacientes (últimos 14 días). El kinesiólogo no recibe aviso por ellos. */
export async function listReminders(): Promise<FollowUpReminder[]> {
  if (env.useMocks) {
    const { mockListReminders } = await import('./mock/alerts')
    return mockListReminders()
  }
  // TODO: conectar con API
  return http.get<FollowUpReminder[]>('/alerts/reminders')
}
