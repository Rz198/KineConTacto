import { isoToday, normalizeText } from '@/lib/format'
import { hasErrors, validateAlertAction, STATUS_ACTIONS } from '@/features/kinesiologo/alerts/validation'
import {
  alertGroupOf,
  isUrgentAlert,
  type AlertAction,
  type AlertActionInput,
  type AlertFilters,
  type AlertSeverity,
  type AlertSummary,
  type ClinicalAlert,
  type FollowUpReminder,
} from '@/types/alert'
import type { AlertStatus } from '@/types/chat'
import { ApiError } from '../http'
import { appendMessage, authorizeChat, findAccount, getStore, listRemindersFor, nextId, openAlert, recordAudit, reopenDuePostponed, runFollowUpRound } from './chatStore'
import { assertMockSession } from './session'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function kinesiologist() {
  const user = findAccount(assertMockSession())
  if (!user) throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  if (user.role !== 'kinesiologo') throw new ApiError('No tienes permiso para realizar esta acción.', 403)
  return user
}

/** Busca una alerta y comprueba que sea de un paciente del kinesiólogo (si no, responde como si no existiera). */
function ownedAlert(userId: string, alertId: string): ClinicalAlert {
  const alert = getStore().alerts.find((a) => a.id === alertId)
  if (!alert) throw new ApiError('No encontramos esta alerta.', 404)
  authorizeChat(userId, alert.chatId)
  return alert
}

const STATUS_ORDER: Record<AlertStatus, number> = { pending: 0, reviewed: 1, escalated: 2, postponed: 3, resolved: 4 }
const SEVERITY_ORDER: Record<AlertSeverity, number> = { alta: 0, media: 1, baja: 2 }

function copy(alert: ClinicalAlert): ClinicalAlert {
  return { ...alert, followUp: alert.followUp ? { ...alert.followUp } : null, actions: alert.actions.map((a) => ({ ...a })) }
}

export async function mockListAlerts(filters: AlertFilters): Promise<ClinicalAlert[]> {
  const user = kinesiologist()
  await delay(300)
  reopenDuePostponed()
  runFollowUpRound()
  const search = normalizeText(filters.search)
  return getStore()
    .alerts.filter((alert) => {
      if (alertGroupOf(alert.type) !== filters.group) return false
      if (!authorizedFor(user.id, alert.chatId)) return false
      if (filters.status === 'abiertas' ? alert.status === 'resolved' : filters.status !== 'todas' && alert.status !== filters.status) return false
      if (filters.type !== 'todos' && alert.type !== filters.type) return false
      return !search || normalizeText(alert.patientName).includes(search)
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
        (b.followUp?.daysInactive ?? 0) - (a.followUp?.daysInactive ?? 0) ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .map(copy)
}

function authorizedFor(userId: string, chatId: string): boolean {
  try {
    authorizeChat(userId, chatId)
    return true
  } catch {
    return false
  }
}

export async function mockGetAlert(alertId: string): Promise<ClinicalAlert> {
  const user = kinesiologist()
  await delay(250)
  reopenDuePostponed()
  runFollowUpRound()
  return copy(ownedAlert(user.id, alertId))
}

/** El kinesiólogo abrió la alerta: pasa de «pendiente» a «revisada» y queda registrado. */
export async function mockOpenAlert(alertId: string): Promise<ClinicalAlert> {
  const user = kinesiologist()
  await delay(150)
  const alert = ownedAlert(user.id, alertId)
  openAlert(alert.id, { id: user.id, role: 'kinesiologo', name: user.name })
  return copy(alert)
}

export async function mockRegisterAlertAction(alertId: string, input: AlertActionInput): Promise<ClinicalAlert> {
  const user = kinesiologist()
  await delay(350)
  const alert = ownedAlert(user.id, alertId)
  if (alert.status === 'resolved') throw new ApiError('Esta alerta ya está resuelta: su registro no se modifica.', 409)

  // Mismas reglas que el formulario: sin motivo no se resuelve, pospone ni escala.
  const errors = validateAlertAction(input, isoToday())
  if (hasErrors(errors)) throw new ApiError(errors.note ?? errors.date ?? errors.destination ?? 'Revisa los datos.', 422)

  const from = alert.status
  const to: AlertStatus =
    input.kind === 'posponer' ? 'postponed' : input.kind === 'escalar' ? 'escalated' : input.kind === 'resolver' ? 'resolved' : from === 'pending' ? 'reviewed' : from

  if (input.kind === 'mensaje') {
    appendMessage(alert.chatId, { id: user.id, role: 'kinesiologo', name: user.name }, { type: 'text', text: input.note.trim(), audio: null, alert: null })
  }

  const entry: AlertAction = {
    id: nextId('ACT'),
    at: new Date().toISOString(),
    byName: user.name,
    byRole: 'kinesiologo',
    kind: input.kind,
    note: input.note.trim(),
    fromStatus: STATUS_ACTIONS.has(input.kind) || from !== to ? from : null,
    toStatus: STATUS_ACTIONS.has(input.kind) || from !== to ? to : null,
    date: input.date ?? null,
    destination: input.destination ?? null,
  }
  alert.actions.push(entry)
  alert.status = to
  alert.postponedUntil = to === 'postponed' ? (input.date ?? null) : null
  recordAudit({ id: user.id, role: 'kinesiologo' }, 'alert_action_recorded', { alertId, chatId: alert.chatId, detail: `${input.kind}: ${from} → ${to}` })
  return copy(alert)
}

export async function mockGetAlertSummary(): Promise<AlertSummary> {
  const user = kinesiologist()
  await delay(80)
  reopenDuePostponed()
  runFollowUpRound()
  const mine = getStore().alerts.filter((a) => authorizedFor(user.id, a.chatId))
  const clinical = mine.filter((a) => alertGroupOf(a.type) === 'clinicas')
  const waiting = new Set(listRemindersFor(user.id).filter((r) => r.respondedAt === null && !r.caseOpen).map((r) => r.patientId))
  return {
    pending: clinical.filter((a) => a.status === 'pending').length,
    pendingHigh: clinical.filter((a) => a.status === 'pending' && isUrgentAlert(a)).length,
    followUpOpen: mine.filter((a) => alertGroupOf(a.type) === 'seguimiento' && a.status !== 'resolved').length,
    remindersAwaiting: waiting.size,
  }
}

/** Recordatorios automáticos que el sistema envió a los pacientes del kinesiólogo (últimos 14 días). */
export async function mockListReminders(): Promise<FollowUpReminder[]> {
  const user = kinesiologist()
  await delay(200)
  runFollowUpRound()
  return listRemindersFor(user.id)
}
