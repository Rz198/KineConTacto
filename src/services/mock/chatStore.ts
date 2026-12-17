import { addDays, daysFromToday, formatClock, formatShortDate, isoToday, startOfWeek } from '@/lib/format'
import { REMINDER_DAYS, decideFollowUp, describeFollowUp } from '@/lib/followUp'
import { BLOCK_ROUTINE_FROM, CRITICAL_PAIN_FROM, HIGH_PAIN_FROM, PAIN_SCALE_MAX, describesAlarmSymptoms } from '@/lib/pain'
import {
  alertGroupOf,
  alertTypeLabels,
  type AlertAction,
  type AlertActionKind,
  type AlertSeverity,
  type ClinicalAlert,
  type FollowUpInfo,
  type FollowUpReminder,
} from '@/types/alert'
import {
  type AlertStatus,
  type AlertType,
  type Chat,
  type ChatAlertPayload,
  type ChatMessage,
} from '@/types/chat'
import type { Patient } from '@/types/patient'
import type { Role } from '@/types'
import { ApiError } from '../http'
import { mockAccounts, type MockAccount } from './accounts'
import { buildPatients } from './patients'
import { THERAPIST, getMockPatientRecord } from './patientRecords'

/**
 * SOLO DATOS SIMULADOS. Imita al backend del chat y de las alertas, incluidas sus reglas:
 * quién puede abrir cada conversación, el aviso de privacidad obligatorio, los no leídos,
 * el estado de las alertas y el registro de auditoría. Todo vive en la memoria de la pestaña
 * (se pierde al recargar); con la API real cada regla de aquí la aplica el servidor.
 */

export const KINESIOLOGIST_ID = 'KIN-001'
export const KINESIOLOGIST_NAME = THERAPIST

// ── Auditoría ──────────────────────────────────────────────────────────────────

export type AuditAction =
  | 'chat_opened'
  | 'message_sent'
  | 'message_read'
  | 'alert_created'
  | 'alert_opened'
  | 'alert_action_recorded'
  | 'alert_updated'
  | 'alert_auto_closed'
  | 'reminder_sent'
  | 'record_updated'
  | 'exercise_uploaded'
  | 'exercise_status_changed'
  | 'exercise_deleted'
  | 'privacy_notice_accepted'
  | 'access_denied'

export interface AuditEvent {
  id: string
  at: string
  actorId: string
  actorRole: Role | 'sistema'
  action: AuditAction
  chatId?: string
  messageId?: string
  alertId?: string
  detail?: string
}

// ── Estado en memoria ──────────────────────────────────────────────────────────

/** Recordatorio automático al paciente; `episode` es la fecha de su última actividad cuando se envió. */
type ReminderRecord = Omit<FollowUpReminder, 'caseOpen'> & { episode: string | null }

interface Store {
  messages: Map<string, ChatMessage[]>
  alerts: ClinicalAlert[]
  reminders: ReminderRecord[]
  audit: AuditEvent[]
  counters: Record<string, number>
}

let store: Store | null = null

export function nextId(prefix: string, width = 3): string {
  const s = getStore()
  s.counters[prefix] = (s.counters[prefix] ?? 0) + 1
  return `${prefix}-${String(s.counters[prefix]).padStart(width, '0')}`
}

export function chatIdOf(patientId: string): string {
  return `CHAT-${patientId}`
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

export function getStore(): Store {
  if (!store) {
    store = { messages: new Map(), alerts: [], reminders: [], audit: [], counters: {} }
    seed(store)
  }
  return store
}

/** Solo para pruebas: vuelve al estado inicial. */
export function resetChatStore(): void {
  store = null
}

export function recordAudit(
  actor: { id: string; role: Role | 'sistema' },
  action: AuditAction,
  extra: Partial<Pick<AuditEvent, 'chatId' | 'messageId' | 'alertId' | 'detail'>> = {},
): void {
  const s = getStore()
  s.audit.push({ id: nextId('AUD', 4), at: new Date().toISOString(), actorId: actor.id, actorRole: actor.role, action, ...extra })
}

export function getAuditTrail(): readonly AuditEvent[] {
  return getStore().audit
}

// ── Semilla ────────────────────────────────────────────────────────────────────

function textMessage(chatId: string, patient: Patient, from: Role, text: string, ago: number, read: boolean): ChatMessage {
  const sentAt = minutesAgo(ago)
  return {
    id: nextId('MSG'),
    chatId,
    senderRole: from,
    senderName: from === 'paciente' ? patient.fullName : KINESIOLOGIST_NAME,
    type: 'text',
    text,
    audio: null,
    sentAt,
    deliveredAt: sentAt,
    readAt: read ? sentAt : null,
    alert: null,
  }
}

function action(
  kind: AlertActionKind,
  note: string,
  ago: number,
  from: AlertStatus | null,
  to: AlertStatus | null,
  extra: Partial<Pick<AlertAction, 'date' | 'destination'>> = {},
): AlertAction {
  return {
    id: nextId('ACT'),
    at: minutesAgo(ago),
    byName: KINESIOLOGIST_NAME,
    byRole: 'kinesiologo',
    kind,
    note,
    fromStatus: from,
    toStatus: to,
    date: extra.date ?? null,
    destination: extra.destination ?? null,
  }
}

function payloadOf(alert: ClinicalAlert): ChatAlertPayload {
  const high = alert.painLevel !== null && alert.painLevel >= HIGH_PAIN_FROM
  return {
    alertId: alert.id,
    alertType: alert.type,
    source: alert.source,
    painLevel: alert.painLevel,
    painScaleMax: PAIN_SCALE_MAX,
    relatedExerciseName: alert.relatedExerciseName,
    relatedVideoId: alert.relatedVideoId,
    highPain: high,
    urgent: alert.painLevel !== null && alert.painLevel >= CRITICAL_PAIN_FROM,
    status: alert.status,
  }
}

function seed(s: Store): void {
  const patients = buildPatients()
  const today = isoToday()
  const byId = new Map(patients.map((p) => [p.id, p]))
  for (const p of patients) s.messages.set(chatIdOf(p.id), [])
  const push = (patientId: string, ...messages: ChatMessage[]) => s.messages.get(chatIdOf(patientId))?.push(...messages)

  // PAC-001 (paciente de prueba): conversación de cuidados, todo leído.
  const p1 = byId.get('PAC-001')!
  const c1 = chatIdOf(p1.id)
  push(
    p1.id,
    textMessage(c1, p1, 'kinesiologo', 'Hola Antonia, soy la Dra. Camila Rojas. Por este chat puedes escribirme dudas sobre tus ejercicios entre sesiones. Si algo duele más de lo habitual, avísame.', 8640, true),
    textMessage(c1, p1, 'paciente', 'Hola doctora, ¿la elevación frontal la puedo hacer con más peso o sigo igual?', 7300, true),
    textMessage(c1, p1, 'kinesiologo', 'Sigue igual por ahora: primero cuidemos la técnica. Lo vemos en la próxima sesión.', 7280, true),
  )

  // PAC-004: una consulta ya resuelta, para ver el historial.
  const p4 = byId.get('PAC-004')!
  const c4 = chatIdOf(p4.id)
  const resolved: ClinicalAlert = {
    id: nextId('ALR'),
    patientId: p4.id,
    patientName: p4.fullName,
    chatId: c4,
    type: 'consulta',
    severity: 'baja',
    source: 'progress_screen',
    createdAt: minutesAgo(14_400),
    periodStart: addDays(today, -13),
    periodEnd: addDays(today, -10),
    summary: '¿Puedo ducharme con agua muy caliente después de los ejercicios?',
    painLevel: null,
    relatedExerciseName: null,
    relatedVideoId: null,
    messageId: null,
    status: 'resolved',
    postponedUntil: null,
    updatedAt: minutesAgo(14_289),
    followUp: null,
    actions: [
      action('revision', 'Alerta abierta para revisión.', 14_300, 'pending', 'reviewed'),
      action('mensaje', 'Mejor con agua tibia y sin dirigirla directo al hombro, por ahora.', 14_290, null, null),
      action('resolver', 'Consulta respondida por el chat.', 14_289, 'reviewed', 'resolved'),
    ],
  }
  const alertMessage = textMessage(c4, p4, 'paciente', resolved.summary, 14_400, true)
  alertMessage.type = 'system_alert'
  alertMessage.alert = payloadOf(resolved)
  resolved.messageId = alertMessage.id
  s.alerts.push(resolved)
  push(
    p4.id,
    alertMessage,
    textMessage(c4, p4, 'kinesiologo', 'Mejor con agua tibia y sin dirigirla directo al hombro, por ahora.', 14_290, true),
    textMessage(c4, p4, 'kinesiologo', '¿Cómo te fue con la rutina de esta semana?', 3000, true),
    textMessage(c4, p4, 'paciente', 'Bien, pude hacer todas.', 2900, true),
  )

  // PAC-002: reporte de dolor alto desde Progreso, sin abrir (alerta destacada).
  const p2 = byId.get('PAC-002')!
  const c2 = chatIdOf(p2.id)
  push(p2.id, textMessage(c2, p2, 'kinesiologo', 'Hola Josefina, ¿cómo vas con la rutina? Cuéntame si algo te molesta.', 4300, true))
  const pain: ClinicalAlert = {
    id: nextId('ALR'),
    patientId: p2.id,
    patientName: p2.fullName,
    chatId: c2,
    type: 'dolor',
    severity: 'alta',
    source: 'progress_screen',
    createdAt: minutesAgo(95),
    periodStart: startOfWeek(today),
    periodEnd: today,
    summary: 'Me dolió bastante al subir el brazo y se quedó molestando un rato.',
    painLevel: 8,
    relatedExerciseName: 'Elevación lateral',
    relatedVideoId: null,
    messageId: null,
    status: 'pending',
    postponedUntil: null,
    updatedAt: minutesAgo(95),
    followUp: null,
    actions: [],
  }
  const painMessage = textMessage(c2, p2, 'paciente', pain.summary, 95, false)
  painMessage.type = 'system_alert'
  painMessage.alert = payloadOf(pain)
  pain.messageId = painMessage.id
  s.alerts.push(pain)
  push(p2.id, painMessage)

  // PAC-003: mensaje nuevo sin leer.
  const p3 = byId.get('PAC-003')!
  push(p3.id, textMessage(chatIdOf(p3.id), p3, 'paciente', 'Doctora, ¿puedo grabar el video mañana? Hoy no alcancé.', 45, false))

  // PAC-006: el kinesiólogo escribió y aún no hay respuesta.
  const p6 = byId.get('PAC-006')!
  push(p6.id, textMessage(chatIdOf(p6.id), p6, 'kinesiologo', 'Francisca, te dejé comentarios en tu último video. Revísalos con calma.', 4000, true))

  // PAC-008: reporte de dolor moderado (menos de 7): es clínico, pero no urgente.
  const p8 = byId.get('PAC-008')!
  const c8 = chatIdOf(p8.id)
  push(p8.id, textMessage(c8, p8, 'kinesiologo', 'Valentina, recuerda avisarme si el hombro se siente inestable.', 5200, true))
  const moderate: ClinicalAlert = {
    id: nextId('ALR'),
    patientId: p8.id,
    patientName: p8.fullName,
    chatId: c8,
    type: 'dolor',
    severity: 'media',
    source: 'progress_screen',
    createdAt: minutesAgo(210),
    periodStart: startOfWeek(today),
    periodEnd: today,
    summary: 'Me molestó un poco al hacer la rotación, pero se pasó al descansar.',
    painLevel: 5,
    relatedExerciseName: 'Rotación externa',
    relatedVideoId: null,
    messageId: null,
    status: 'pending',
    postponedUntil: null,
    updatedAt: minutesAgo(210),
    followUp: null,
    actions: [],
  }
  const moderateMessage = textMessage(c8, p8, 'paciente', moderate.summary, 210, false)
  moderateMessage.type = 'system_alert'
  moderateMessage.alert = payloadOf(moderate)
  moderate.messageId = moderateMessage.id
  s.alerts.push(moderate)
  push(p8.id, moderateMessage)

  // Dolor alto registrado en una sesión en casa: una sola alerta urgente por paciente.
  let offset = 0
  for (const patient of patients) {
    const record = getMockPatientRecord(patient.id)
    if (!record) continue
    const { lastPain } = record.indicators
    if (patient.status === 'activo' && lastPain && lastPain.value >= HIGH_PAIN_FROM) {
      const createdAt = minutesAgo(180 + offset++ * 17)
      s.alerts.push({
        id: nextId('ALR'),
        patientId: patient.id,
        patientName: patient.fullName,
        chatId: chatIdOf(patient.id),
        type: 'dolor',
        severity: 'alta',
        source: 'rules_engine',
        createdAt,
        periodStart: addDays(today, -6),
        periodEnd: today,
        summary: `Último dolor registrado en una sesión en casa: ${lastPain.value}/${PAIN_SCALE_MAX} (${formatShortDate(lastPain.date)}).`,
        painLevel: lastPain.value,
        relatedExerciseName: null,
        relatedVideoId: null,
        messageId: null,
        status: 'pending',
        postponedUntil: null,
        updatedAt: createdAt,
        followUp: null,
        actions: [],
      })
    }
  }

  // Inactividad: recordatorios al paciente y, si no responde, un solo caso para el kinesiólogo (ver lib/followUp.ts).
  applyFollowUpRules(buildFollowUpSnapshots(), today)

  // Un par de casos ya trabajados, para que el historial tenga contenido.
  const find = (patientId: string, type: AlertType) => s.alerts.find((a) => a.patientId === patientId && a.type === type)
  const reviewed = find('PAC-007', 'falta-adherencia')
  if (reviewed) {
    reviewed.status = 'reviewed'
    reviewed.actions.push(action('revision', 'Alerta abierta para revisión.', 60, 'pending', 'reviewed'))
  }
  const postponed = find('PAC-009', 'riesgo-abandono')
  if (postponed) {
    postponed.status = 'postponed'
    postponed.postponedUntil = addDays(today, 2)
    postponed.actions.push(
      action('revision', 'Alerta abierta para revisión.', 4400, 'pending', 'reviewed'),
      action('posponer', 'Se intentó llamar al paciente sin respuesta; se vuelve a intentar en unos días.', 4390, 'reviewed', 'postponed', { date: postponed.postponedUntil }),
    )
  }
  const escalated = find('PAC-010', 'riesgo-abandono')
  if (escalated) {
    escalated.status = 'escalated'
    escalated.actions.push(
      action('revision', 'Alerta abierta para revisión.', 5800, 'pending', 'reviewed'),
      action('nota', 'Paciente sin contacto hace más de un mes; se pausó el plan.', 5790, null, null),
      action('escalar', 'Se solicita a coordinación intentar contacto por otro medio.', 5780, 'reviewed', 'escalated', { destination: 'Coordinación de la institución' }),
    )
  }
}

// ── Consultas del store ────────────────────────────────────────────────────────

export function findAccount(userId: string): MockAccount | undefined {
  return mockAccounts.find((a) => a.id === userId)
}

export function listPatients(): Patient[] {
  return buildPatients()
}

/** Pacientes asignados o tratados por el kinesiólogo (en esta demostración, todos los de la lista). */
export function isAssigned(kinesiologistId: string, patientId: string): boolean {
  return kinesiologistId === KINESIOLOGIST_ID && listPatients().some((p) => p.id === patientId)
}

export function messagesOf(chatId: string): ChatMessage[] {
  return getStore().messages.get(chatId) ?? []
}

/** Copia del mensaje con el estado actual de su alerta. */
export function withLiveAlertStatus(message: ChatMessage): ChatMessage {
  if (!message.alert) return { ...message }
  const alert = getStore().alerts.find((a) => a.id === message.alert?.alertId)
  return { ...message, alert: { ...message.alert, status: alert?.status ?? message.alert.status } }
}

export function buildChat(chatId: string): Chat | null {
  const patient = listPatients().find((p) => chatIdOf(p.id) === chatId)
  if (!patient) return null
  const messages = messagesOf(chatId)
  const last = messages[messages.length - 1]
  return {
    id: chatId,
    patientId: patient.id,
    patientName: patient.fullName,
    kinesiologistId: KINESIOLOGIST_ID,
    kinesiologistName: KINESIOLOGIST_NAME,
    createdAt: messages[0]?.sentAt ?? minutesAgo(10_080),
    lastMessageAt: last?.sentAt ?? null,
    unreadCountPatient: messages.filter((m) => m.senderRole !== 'paciente' && m.readAt === null).length,
    unreadCountKinesiologist: messages.filter((m) => m.senderRole !== 'kinesiologo' && m.readAt === null).length,
  }
}

/**
 * Autorización por rol y por relación paciente–kinesiólogo.
 * Quien no corresponde recibe el mismo 404 que un chat inexistente (no se revela cuál es el caso) y queda en la auditoría.
 */
export function authorizeChat(userId: string, chatId: string): { chat: Chat; user: MockAccount } {
  const user = findAccount(userId)
  const chat = buildChat(chatId)
  const allowed =
    !!user &&
    !!chat &&
    (user.role === 'paciente' ? chat.patientId === user.id : chat.kinesiologistId === user.id && isAssigned(user.id, chat.patientId))
  if (!user || !chat || !allowed) {
    recordAudit({ id: userId, role: user?.role ?? 'sistema' }, 'access_denied', { chatId })
    throw new ApiError('No encontramos esta conversación.', 404)
  }
  return { chat, user }
}

export function previewOf(message: ChatMessage): string {
  if (message.type === 'audio') return `Mensaje de voz · ${formatClock(message.audio?.durationSeconds ?? 0)}`
  if (message.type === 'system_alert') {
    const a = message.alert
    if (a?.painLevel !== null && a?.painLevel !== undefined) return `Alerta: dolor ${a.painLevel}/${a.painScaleMax}`
    return 'Alerta automática'
  }
  const text = message.text ?? ''
  return text.length > 70 ? `${text.slice(0, 67)}…` : text
}

// ── Escritura ──────────────────────────────────────────────────────────────────

export function appendMessage(
  chatId: string,
  sender: { id: string; role: Role; name: string },
  content: Pick<ChatMessage, 'type' | 'text' | 'audio' | 'alert'>,
): ChatMessage {
  const sentAt = new Date().toISOString()
  const message: ChatMessage = {
    id: nextId('MSG'),
    chatId,
    senderRole: sender.role,
    senderName: sender.name,
    sentAt,
    deliveredAt: sentAt,
    readAt: null,
    ...content,
  }
  const list = getStore().messages.get(chatId)
  if (!list) throw new ApiError('No encontramos esta conversación.', 404)
  list.push(message)
  recordAudit({ id: sender.id, role: sender.role }, 'message_sent', { chatId, messageId: message.id, detail: content.type })
  return message
}

/** Marca como leído lo que escribió la otra persona. Si lee el kinesiólogo, las alertas sin abrir pasan a «revisada». */
export function markRead(chatId: string, reader: { id: string; role: Role; name: string }): number {
  const now = new Date().toISOString()
  let count = 0
  for (const message of messagesOf(chatId)) {
    if (message.senderRole === reader.role || message.readAt !== null) continue
    message.readAt = now
    count += 1
    if (reader.role === 'kinesiologo' && message.alert) openAlert(message.alert.alertId, reader)
  }
  if (count > 0) recordAudit({ id: reader.id, role: reader.role }, 'message_read', { chatId, detail: `${count} mensajes` })
  return count
}

/** El kinesiólogo abrió la alerta: de «pendiente» pasa a «revisada» y queda el registro. */
export function openAlert(alertId: string, actor: { id: string; role: Role; name: string }): void {
  const alert = getStore().alerts.find((a) => a.id === alertId)
  if (!alert || alert.status !== 'pending') return
  alert.actions.push({
    id: nextId('ACT'),
    at: new Date().toISOString(),
    byName: actor.name,
    byRole: actor.role,
    kind: 'revision',
    note: 'Alerta abierta para revisión.',
    fromStatus: 'pending',
    toStatus: 'reviewed',
    date: null,
    destination: null,
  })
  alert.status = 'reviewed'
  recordAudit({ id: actor.id, role: actor.role }, 'alert_opened', { alertId, chatId: alert.chatId })
}

export interface ProgressAlertInput {
  kind: 'duda' | 'dolor' | 'dificultad'
  text: string
  pain?: number
  exerciseName?: string | null
  videoId?: string | null
}

/**
 * Una consulta o reporte desde «Mi progreso» crea, en un solo paso, la alerta y su mensaje en el chat.
 * El texto del paciente se guarda tal cual; nunca se reemplaza ni se responde automáticamente.
 */
export function createProgressAlert(patient: { id: string; name: string }, input: ProgressAlertInput): { alert: ClinicalAlert; message: ChatMessage } {
  const s = getStore()
  const chatId = chatIdOf(patient.id)
  const today = isoToday()
  const painLevel = input.kind === 'dolor' ? (input.pain ?? null) : null
  const high = painLevel !== null && painLevel >= HIGH_PAIN_FROM
  const urgent = (painLevel !== null && painLevel >= CRITICAL_PAIN_FROM) || describesAlarmSymptoms(input.text)
  const type: AlertType = input.kind === 'dolor' ? 'dolor' : input.kind === 'dificultad' ? 'dificultad-ejercicio' : 'consulta'
  const severity: AlertSeverity = high || urgent ? 'alta' : type === 'dolor' ? 'media' : 'baja'

  const alert: ClinicalAlert = {
    id: nextId('ALR'),
    patientId: patient.id,
    patientName: patient.name,
    chatId,
    type,
    severity,
    source: 'progress_screen',
    createdAt: new Date().toISOString(),
    periodStart: startOfWeek(today),
    periodEnd: today,
    summary: input.text,
    painLevel,
    relatedExerciseName: input.exerciseName ?? null,
    relatedVideoId: input.videoId ?? null,
    messageId: null,
    status: 'pending',
    postponedUntil: null,
    updatedAt: new Date().toISOString(),
    followUp: null,
    actions: [],
  }
  const message = appendMessage(chatId, { id: patient.id, role: 'paciente', name: patient.name }, {
    type: 'system_alert',
    text: input.text,
    audio: null,
    alert: { ...payloadOf(alert), urgent },
  })
  alert.messageId = message.id
  s.alerts.push(alert)
  recordAudit({ id: patient.id, role: 'paciente' }, 'alert_created', { alertId: alert.id, chatId, messageId: message.id, detail: type })
  return { alert, message }
}

/** Una alerta pospuesta vuelve sola a «pendiente» al cumplirse el plazo; queda registrado. */
export function reopenDuePostponed(): void {
  const today = isoToday()
  for (const alert of getStore().alerts) {
    if (alert.status !== 'postponed' || !alert.postponedUntil || alert.postponedUntil > today) continue
    alert.actions.push({
      id: nextId('ACT'),
      at: new Date().toISOString(),
      byName: 'Sistema',
      byRole: 'sistema',
      kind: 'revision',
      note: 'Se cumplió el plazo de aplazamiento: la alerta vuelve a pendiente.',
      fromStatus: 'postponed',
      toStatus: 'pending',
      date: null,
      destination: null,
    })
    alert.status = 'pending'
    alert.postponedUntil = null
  }
}


// ── Seguimiento por inactividad y dolor alto (reglas del sistema) ──────────────

const SYSTEM_ACTOR = { id: 'SISTEMA', role: 'sistema' as const }
const REMINDER_CHANNEL = 'Aviso en la app y correo'

/** Fecha ISO local + hora → fecha y hora ISO. */
function atLocal(date: string, hour: number): string {
  return new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).toISOString()
}

/** La más antigua de dos fechas ISO: nada de lo que hace el sistema queda en el futuro. */
function notAfterNow(iso: string): string {
  const now = new Date().toISOString()
  return iso > now ? now : iso
}

function systemAction(kind: AlertActionKind, note: string, from: AlertStatus | null = null, to: AlertStatus | null = null, at: string = new Date().toISOString()): AlertAction {
  return { id: nextId('ACT'), at, byName: 'Sistema', byRole: 'sistema', kind, note, fromStatus: from, toStatus: to, date: null, destination: null }
}

/** Lo que las reglas necesitan saber de cada paciente. */
export interface FollowUpSnapshot {
  patientId: string
  patientName: string
  tracked: boolean
  /** Días desde su última actividad; null si nunca registró nada. */
  daysInactive: number | null
  /** Fecha ISO de la última actividad (identifica el episodio de inactividad). */
  lastActive: string | null
  missedStreak: number
}

/**
 * Actividad = sesión o dolor marcado antes de la rutina. Un paciente que marcó 10/10 y quedó sin ejercicios por hoy
 * está activo: no se le recuerda nada.
 */
export function buildFollowUpSnapshots(): FollowUpSnapshot[] {
  const today = isoToday()
  return listPatients().flatMap((patient): FollowUpSnapshot[] => {
    const record = getMockPatientRecord(patient.id)
    if (!record) return []
    const lastCheckIn = record.painCheckIns[0]?.date
    const fromCheckIn = lastCheckIn ? 0 - daysFromToday(lastCheckIn) : null
    const fromSessions = record.indicators.daysInactive
    const candidates = [fromSessions, fromCheckIn].filter((value): value is number => value !== null)
    const daysInactive = candidates.length > 0 ? Math.min(...candidates) : null
    let missedStreak = 0
    for (const session of record.sessions) {
      if (session.status !== 'omitida') break
      missedStreak += 1
    }
    return [
      {
        patientId: patient.id,
        patientName: patient.fullName,
        tracked: patient.status !== 'alta',
        daysInactive,
        lastActive: daysInactive === null ? null : addDays(today, -daysInactive),
        missedStreak,
      },
    ]
  })
}

function openFollowUpCase(patientId: string): ClinicalAlert | undefined {
  return getStore().alerts.find(
    (a) => a.patientId === patientId && a.source === 'rules_engine' && alertGroupOf(a.type) === 'seguimiento' && a.status !== 'resolved',
  )
}

/**
 * Una ronda de las reglas (en producción, una tarea diaria del servidor). Es idempotente: repetirla no duplica nada.
 *  1. Al paciente inactivo se le envía el recordatorio que corresponde. El kinesiólogo no recibe aviso.
 *  2. Si pasan los días sin respuesta (o hay un patrón), se abre UN caso por paciente; en las rondas siguientes ese
 *     mismo caso se actualiza en vez de crear otro.
 *  3. Si el paciente retoma su actividad, los recordatorios quedan respondidos y el caso se cierra solo.
 */
export function applyFollowUpRules(snapshots: FollowUpSnapshot[], today: string = isoToday()): void {
  const s = getStore()
  const now = new Date().toISOString()

  for (const snap of snapshots) {
    const decision = decideFollowUp(snap)
    const mine = s.reminders.filter((r) => r.patientId === snap.patientId)

    // Recordatorios de una inactividad anterior: el paciente ya volvió.
    for (const reminder of mine) {
      if (reminder.respondedAt === null && reminder.episode !== snap.lastActive) reminder.respondedAt = now
    }

    // 1. Recordatorios que ya corresponden y no se enviaron.
    const episodeReminders = mine.filter((r) => r.episode === snap.lastActive)
    if (snap.daysInactive !== null) {
      for (let k = episodeReminders.length; k < decision.remindersDue; k += 1) {
        const threshold = REMINDER_DAYS[k]
        if (threshold === undefined) break
        const daysSinceThreshold = snap.daysInactive - threshold
        const reminder: ReminderRecord = {
          id: nextId('REM'),
          patientId: snap.patientId,
          patientName: snap.patientName,
          sentAt: daysSinceThreshold <= 0 ? now : notAfterNow(atLocal(addDays(today, -daysSinceThreshold), 9)),
          daysInactive: threshold,
          channel: REMINDER_CHANNEL,
          respondedAt: null,
          episode: snap.lastActive,
        }
        s.reminders.push(reminder)
        episodeReminders.push(reminder)
        recordAudit(SYSTEM_ACTOR, 'reminder_sent', { detail: `${snap.patientId}: ${threshold} días sin actividad` })
        const openCase = openFollowUpCase(snap.patientId)
        if (openCase) openCase.actions.push(reminderAction(reminder))
      }
    }

    // 2 y 3. El caso del kinesiólogo.
    const open = openFollowUpCase(snap.patientId)
    if (decision.stage !== 'caso' || decision.caseType === null) {
      if (open) closeFollowUpCase(open, snap.lastActive)
      continue
    }

    const info: FollowUpInfo = {
      daysInactive: snap.daysInactive,
      missedStreak: snap.missedStreak,
      remindersSent: episodeReminders.length,
      lastReminderAt: episodeReminders[episodeReminders.length - 1]?.sentAt ?? null,
    }
    const severity: AlertSeverity = decision.caseType === 'riesgo-abandono' ? 'media' : 'baja'
    const summary = describeFollowUp(info)

    if (open) {
      const changed = JSON.stringify(open.followUp) !== JSON.stringify(info)
      if (open.type !== decision.caseType) {
        open.actions.push(
          systemAction('actualizacion', `El caso pasó de «${alertTypeLabels[open.type]}» a «${alertTypeLabels[decision.caseType]}» (${snap.daysInactive ?? 0} días sin actividad).`),
        )
        open.type = decision.caseType
      }
      open.severity = severity
      open.periodEnd = today
      open.summary = summary
      open.followUp = info
      if (changed) {
        open.updatedAt = now
        recordAudit(SYSTEM_ACTOR, 'alert_updated', { alertId: open.id, chatId: open.chatId, detail: 'seguimiento' })
      }
      continue
    }

    const triggeredDays = snap.daysInactive === null ? 0 : snap.daysInactive - 7
    const createdAt = triggeredDays > 0 && snap.missedStreak < 3 ? notAfterNow(atLocal(addDays(today, -triggeredDays), 8)) : now
    const alert: ClinicalAlert = {
      id: nextId('ALR'),
      patientId: snap.patientId,
      patientName: snap.patientName,
      chatId: chatIdOf(snap.patientId),
      type: decision.caseType,
      severity,
      source: 'rules_engine',
      createdAt,
      periodStart: addDays(today, -13),
      periodEnd: today,
      summary,
      painLevel: null,
      relatedExerciseName: null,
      relatedVideoId: null,
      messageId: null,
      status: 'pending',
      postponedUntil: null,
      updatedAt: now,
      followUp: info,
      actions: episodeReminders.map(reminderAction),
    }
    s.alerts.push(alert)
    recordAudit(SYSTEM_ACTOR, 'alert_created', { alertId: alert.id, chatId: alert.chatId, detail: alert.type })
  }
}

function reminderAction(reminder: ReminderRecord): AlertAction {
  return systemAction(
    'recordatorio',
    `Recordatorio automático enviado al paciente (${reminder.daysInactive} días sin actividad). ${reminder.channel}.`,
    null,
    null,
    reminder.sentAt,
  )
}

function closeFollowUpCase(alert: ClinicalAlert, lastActive: string | null): void {
  const from = alert.status
  alert.actions.push(
    systemAction(
      'cierre-automatico',
      lastActive
        ? `El paciente retomó su actividad (última: ${formatShortDate(lastActive)}). El caso se cerró solo; no hace falta registrar un motivo.`
        : 'Ya no se cumplen las condiciones del caso. Se cerró solo.',
      from,
      'resolved',
    ),
  )
  alert.status = 'resolved'
  alert.postponedUntil = null
  alert.updatedAt = new Date().toISOString()
  recordAudit(SYSTEM_ACTOR, 'alert_auto_closed', { alertId: alert.id, chatId: alert.chatId, detail: `${from} → resolved` })
}

/** Corre las reglas con los datos actuales de todos los pacientes. */
export function runFollowUpRound(): void {
  applyFollowUpRules(buildFollowUpSnapshots())
}

/** El recordatorio que el paciente aún no responde (el último), o null. */
export function activeReminderFor(patientId: string): { sentAt: string } | null {
  const pending = getStore().reminders.filter((r) => r.patientId === patientId && r.respondedAt === null)
  const last = pending[pending.length - 1]
  return last ? { sentAt: last.sentAt } : null
}

/** Recordatorios de los últimos 14 días de los pacientes del kinesiólogo: primero los que siguen sin respuesta. */
export function listRemindersFor(kinesiologistId: string): FollowUpReminder[] {
  const since = atLocal(addDays(isoToday(), -14), 0)
  return getStore()
    .reminders.filter((r) => r.sentAt >= since && isAssigned(kinesiologistId, r.patientId))
    .map(({ episode: _episode, ...reminder }): FollowUpReminder => ({ ...reminder, caseOpen: openFollowUpCase(reminder.patientId) !== undefined }))
    .sort((a, b) => Number(a.respondedAt !== null) - Number(b.respondedAt !== null) || b.sentAt.localeCompare(a.sentAt))
}

/**
 * Dolor alto (7 o más) marcado por el paciente, antes de la rutina o al terminar un ejercicio. Es lo único que pide
 * atención rápida. Hay UNA alerta abierta por paciente: un nuevo registro la actualiza y, si el kinesiólogo ya la había
 * revisado o pospuesto, la vuelve a poner como pendiente para que no quede escondida.
 */
export function raiseHighPainAlert(
  patient: { id: string; name: string },
  pain: number,
  context: { kind: 'check-in' } | { kind: 'sesion'; exerciseName: string },
): ClinicalAlert {
  const s = getStore()
  const today = isoToday()
  const now = new Date().toISOString()
  const summary =
    context.kind === 'check-in'
      ? `Marcó dolor ${pain}/${PAIN_SCALE_MAX} antes de comenzar su rutina de hoy.${pain >= BLOCK_ROUTINE_FROM ? ' La rutina de hoy quedó bloqueada.' : ''}`
      : `Terminó «${context.exerciseName}» con dolor ${pain}/${PAIN_SCALE_MAX}.`
  const exercise = context.kind === 'sesion' ? context.exerciseName : null

  const open = s.alerts.find((a) => a.patientId === patient.id && a.source === 'rules_engine' && a.type === 'dolor' && a.status !== 'resolved')
  if (open) {
    const from = open.status
    const resurface = from === 'reviewed' || from === 'postponed'
    open.painLevel = pain
    open.summary = summary
    open.periodEnd = today
    open.relatedExerciseName = exercise ?? open.relatedExerciseName
    open.updatedAt = now
    if (resurface) {
      open.status = 'pending'
      open.postponedUntil = null
    }
    open.actions.push(systemAction('actualizacion', `Nuevo registro de dolor alto: ${summary}`, resurface ? from : null, resurface ? 'pending' : null))
    recordAudit(SYSTEM_ACTOR, 'alert_updated', { alertId: open.id, chatId: open.chatId, detail: `dolor ${pain}` })
    return open
  }

  const alert: ClinicalAlert = {
    id: nextId('ALR'),
    patientId: patient.id,
    patientName: patient.name,
    chatId: chatIdOf(patient.id),
    type: 'dolor',
    severity: 'alta',
    source: 'rules_engine',
    createdAt: now,
    periodStart: today,
    periodEnd: today,
    summary,
    painLevel: pain,
    relatedExerciseName: exercise,
    relatedVideoId: null,
    messageId: null,
    status: 'pending',
    postponedUntil: null,
    updatedAt: now,
    followUp: null,
    actions: [],
  }
  s.alerts.push(alert)
  recordAudit(SYSTEM_ACTOR, 'alert_created', { alertId: alert.id, chatId: alert.chatId, detail: `dolor ${pain}` })
  return alert
}
