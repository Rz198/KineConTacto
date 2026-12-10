import type { Role } from './index'
import type { AlertSource, AlertStatus, AlertType } from './chat'

/** Alertas y seguimiento del kinesiólogo. Cada acción queda registrada y no se borra. */

export type AlertSeverity = 'alta' | 'media' | 'baja'

/**
 * Qué se registra sobre una alerta.
 * - Documentar: mensaje al paciente, control, derivación, nota.
 * - Cambiar el estado: posponer, escalar, resolver (exigen motivo).
 * - revision: la deja el sistema cuando el kinesiólogo abre la alerta.
 */
export type AlertActionKind = 'revision' | 'mensaje' | 'control' | 'derivacion' | 'nota' | 'posponer' | 'escalar' | 'resolver'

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
  /** Historial de acciones, la más antigua primero. */
  actions: AlertAction[]
}

export type AlertStatusFilter = 'abiertas' | 'pending' | 'postponed' | 'escalated' | 'resolved' | 'todas'

export interface AlertFilters {
  status: AlertStatusFilter
  type: AlertType | 'todos'
  /** Texto libre sobre el nombre del paciente. */
  search: string
}

export interface AlertActionInput {
  kind: Exclude<AlertActionKind, 'revision'>
  note: string
  /** Obligatoria al pedir un control o posponer (ISO, yyyy-mm-dd). */
  date?: string
  /** Obligatoria al derivar o escalar. */
  destination?: string
}

export interface AlertSummary {
  /** Alertas sin abrir. */
  pending: number
  /** Sin abrir y de severidad alta. */
  pendingHigh: number
  postponed: number
  escalated: number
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
}

/** A quién se puede derivar o escalar. La lista real la define la institución. */
export const ESCALATION_DESTINATIONS = [
  'Médico tratante',
  'Servicio de urgencia',
  'Otro profesional de salud',
  'Coordinación de la institución',
] as const
