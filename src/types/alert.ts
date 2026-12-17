import type { Role } from './index'
import type { AlertSource, AlertStatus, AlertType } from './chat'

/** Alertas y seguimiento del kinesiólogo. Cada acción queda registrada y no se borra. */

export type AlertSeverity = 'alta' | 'media' | 'baja'

/**
 * Qué se registra sobre una alerta.
 * - Documentar: mensaje al paciente, control, derivación, nota.
 * - Cambiar el estado: posponer, escalar, resolver (exigen motivo).
 * - revision: la deja el sistema cuando el kinesiólogo abre la alerta.
 * - recordatorio / actualizacion / cierre-automatico: los deja el sistema en los casos de seguimiento.
 */
export type AlertActionKind =
  | 'revision'
  | 'mensaje'
  | 'control'
  | 'derivacion'
  | 'nota'
  | 'posponer'
  | 'escalar'
  | 'resolver'
  | 'recordatorio'
  | 'actualizacion'
  | 'cierre-automatico'

/** Lo que registra solo el sistema; el kinesiólogo no puede crearlo desde el formulario. */
export type SystemActionKind = 'revision' | 'recordatorio' | 'actualizacion' | 'cierre-automatico'

export interface AlertAction {
  id: string
  /** Fecha y hora ISO. */
  at: string
  byName: string
  byRole: Role | 'sistema'
  kind: AlertActionKind
  /** Motivo, acción o texto del mensaje. */
  note: string
  fromStatus: AlertStatus | null
  toStatus: AlertStatus | null
  /** Fecha del control o hasta cuándo se pospone (ISO, solo fecha). */
  date: string | null
  /** A quién se deriva o escala. */
  destination: string | null
}

/** Cómo va un caso de seguimiento (inactividad o sesiones omitidas). Se reescribe en cada ronda del sistema. */
export interface FollowUpInfo {
  daysInactive: number | null
  missedStreak: number
  remindersSent: number
  /** Fecha y hora ISO del último recordatorio automático al paciente. */
  lastReminderAt: string | null
}

/** Recordatorio automático que el sistema envió al paciente. El kinesiólogo no recibe aviso por él. */
export interface FollowUpReminder {
  id: string
  patientId: string
  patientName: string
  /** Fecha y hora ISO de envío. */
  sentAt: string
  /** Días sin actividad cuando se envió. */
  daysInactive: number
  channel: string
  /** Fecha y hora ISO en que el paciente retomó su actividad; null mientras no responda. */
  respondedAt: string | null
  /** El paciente sigue sin responder y ya tiene un caso abierto para el kinesiólogo. */
  caseOpen: boolean
}

export interface ClinicalAlert {
  id: string
  patientId: string
  patientName: string
  chatId: string
  type: AlertType
  severity: AlertSeverity
  source: AlertSource
  /** Fecha y hora ISO en que se generó. */
  createdAt: string
  /** Período evaluado (fechas ISO, ambas incluidas). */
  periodStart: string
  periodEnd: string
  summary: string
  painLevel: number | null
  relatedExerciseName: string | null
  relatedVideoId: string | null
  /** Mensaje del chat asociado (solo las que nacen en «Mi progreso»). */
  messageId: string | null
  status: AlertStatus
  postponedUntil: string | null
  /** Última vez que el sistema o el kinesiólogo actualizó el caso (ISO). */
  updatedAt: string
  /** Solo en los casos de seguimiento. */
  followUp: FollowUpInfo | null
  /** Historial de acciones, la más antigua primero. */
  actions: AlertAction[]
}

/**
 * Dos bandejas:
 * - clinicas: el paciente escribió o reportó dolor. Lo urgente (dolor alto) va primero.
 * - seguimiento: inactividad y riesgo de abandono. Es un resumen; el sistema ya avisó al paciente.
 */
export type AlertGroup = 'clinicas' | 'seguimiento'

export function alertGroupOf(type: AlertType): AlertGroup {
  return type === 'falta-adherencia' || type === 'riesgo-abandono' ? 'seguimiento' : 'clinicas'
}

/** Lo único que pide atención rápida: una alerta clínica de prioridad alta (dolor alto o síntomas de alarma). */
export function isUrgentAlert(alert: Pick<ClinicalAlert, 'type' | 'severity' | 'status'>): boolean {
  return alertGroupOf(alert.type) === 'clinicas' && alert.severity === 'alta' && alert.status !== 'resolved'
}

export const alertGroupTypes: Record<AlertGroup, AlertType[]> = {
  clinicas: ['consulta', 'dolor', 'dificultad-ejercicio', 'otro'],
  seguimiento: ['falta-adherencia', 'riesgo-abandono'],
}

export type AlertStatusFilter = 'abiertas' | 'pending' | 'postponed' | 'escalated' | 'resolved' | 'todas'

export interface AlertFilters {
  group: AlertGroup
  status: AlertStatusFilter
  type: AlertType | 'todos'
  /** Texto libre sobre el nombre del paciente. */
  search: string
}

export interface AlertActionInput {
  kind: Exclude<AlertActionKind, SystemActionKind>
  note: string
  /** Obligatoria al pedir un control o posponer (ISO, yyyy-mm-dd). */
  date?: string
  /** Obligatoria al derivar o escalar. */
  destination?: string
}

export interface AlertSummary {
  /** Alertas clínicas sin abrir (incluye las urgentes). Es lo que cuenta el indicador del menú. */
  pending: number
  /** Urgentes sin abrir: dolor alto. */
  pendingHigh: number
  /** Casos de seguimiento abiertos (inactividad, abandono). */
  followUpOpen: number
  /** Recordatorios automáticos enviados a pacientes que aún no responden. */
  remindersAwaiting: number
}

export const alertTypeLabels: Record<AlertType, string> = {
  consulta: 'Consulta del paciente',
  dolor: 'Reporte de dolor',
  'dificultad-ejercicio': 'Dificultad con un ejercicio',
  'falta-adherencia': 'Falta de adherencia',
  'riesgo-abandono': 'Riesgo de abandono',
  otro: 'Otra alerta',
}

export const alertStatusLabels: Record<AlertStatus, string> = {
  pending: 'Pendiente',
  reviewed: 'Revisada',
  postponed: 'Pospuesta',
  escalated: 'Escalada',
  resolved: 'Resuelta',
}

export const alertSeverityLabels: Record<AlertSeverity, string> = {
  alta: 'Prioridad alta',
  media: 'Prioridad media',
  baja: 'Prioridad baja',
}

export const alertActionLabels: Record<AlertActionKind, string> = {
  revision: 'Alerta abierta para revisión',
  mensaje: 'Mensaje al paciente',
  control: 'Control indicado',
  derivacion: 'Derivación',
  nota: 'Nota clínica',
  posponer: 'Pospuesta',
  escalar: 'Escalada',
  resolver: 'Resuelta',
  recordatorio: 'Recordatorio automático al paciente',
  actualizacion: 'Caso actualizado por el sistema',
  'cierre-automatico': 'Cerrado automáticamente',
}

/** A quién se puede derivar o escalar. La lista real la define la institución. */
export const ESCALATION_DESTINATIONS = [
  'Médico tratante',
  'Servicio de urgencia',
  'Otro profesional de salud',
  'Coordinación de la institución',
] as const
