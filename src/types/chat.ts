import type { PatientStatus } from './patient'
import type { Role } from './index'

/**
 * Chat clínico entre un paciente y su kinesiólogo tratante.
 * Nombres en camelCase; la equivalencia con los campos del requisito está en docs/CHAT_Y_ALERTAS.md.
 */

export type MessageType = 'text' | 'audio' | 'system_alert'

/** Tipo de alerta. «riesgo-abandono» y «falta-adherencia» las genera el sistema y no pasan por el chat del paciente. */
export type AlertType = 'consulta' | 'dolor' | 'dificultad-ejercicio' | 'falta-adherencia' | 'riesgo-abandono' | 'otro'

/** De dónde nace la alerta: la pantalla «Mi progreso» del paciente o las reglas automáticas del sistema. */
export type AlertSource = 'progress_screen' | 'rules_engine'

/** pending = sin abrir · reviewed = el kinesiólogo la abrió · postponed / escalated = con motivo registrado · resolved = cerrada. */
export type AlertStatus = 'pending' | 'reviewed' | 'postponed' | 'escalated' | 'resolved'

/** Datos estructurados de un mensaje automático (message_type = system_alert). */
export interface ChatAlertPayload {
  alertId: string
  alertType: AlertType
  source: AlertSource
  /** Dolor NRS reportado; null si no aplica. */
  painLevel: number | null
  painScaleMax: number
  relatedExerciseName: string | null
  relatedVideoId: string | null
  /** Dolor en el umbral «alto» (ver lib/pain.ts). */
  highPain: boolean
  /** Dolor crítico o síntomas de alarma descritos: se muestra la recomendación de contacto inmediato. */
  urgent: boolean
  /** Estado actual de la alerta (se actualiza cuando el kinesiólogo la revisa o la resuelve). */
  status: AlertStatus
}

export interface AudioContent {
  /**
   * Con la API real es una dirección firmada, de un solo uso y de corta vigencia (nunca pública ni predecible).
   * En la versión simulada es un blob en memoria.
   */
  url: string
  durationSeconds: number
}

export interface ChatMessage {
  id: string
  chatId: string
  senderRole: Role
  senderName: string
  type: MessageType
  /** Texto del mensaje; en una alerta, el texto original del paciente tal como lo escribió. */
  text: string | null
  audio: AudioContent | null
  /** Fecha y hora ISO de envío. */
  sentAt: string
  deliveredAt: string | null
  /** null = aún no leído por la otra persona. */
  readAt: string | null
  alert: ChatAlertPayload | null
}

export interface Chat {
  id: string
  patientId: string
  patientName: string
  kinesiologistId: string
  kinesiologistName: string
  createdAt: string
  lastMessageAt: string | null
  unreadCountPatient: number
  unreadCountKinesiologist: number
}

export type ChatListStatus = 'sin-mensajes' | 'nuevo-mensaje' | 'alerta-dolor' | 'ultima-actividad'

/** Una fila de la lista de chats del kinesiólogo. */
export interface ChatSummary {
  chatId: string
  patientId: string
  patientName: string
  patientStatus: PatientStatus
  status: ChatListStatus
  lastMessageAt: string | null
  lastMessagePreview: string | null
  unreadCount: number
  /** Alertas de dolor alto que el kinesiólogo aún no abre. */
  pendingPainAlerts: number
}

export interface ChatConversation {
  chat: Chat
  /** Orden cronológico (la más antigua primero). */
  messages: ChatMessage[]
}

/** Aceptación del aviso de privacidad de quien está conectado (privacy_notice_*). */
export interface PrivacyNoticeState {
  /** Versión vigente del aviso. */
  version: string
  acceptedAt: string | null
  acceptedVersion: string | null
  needsAcceptance: boolean
}

export interface UnreadSummary {
  /** Mensajes sin leer en todos los chats de la persona conectada. */
  unreadMessages: number
}

/**
 * Versión vigente del aviso de privacidad del chat. Al cambiar el texto se sube la versión y
 * todas las personas deben volver a aceptarlo (se guarda con privacy_notice_version).
 */
export const PRIVACY_NOTICE_VERSION = '2026-12-v1'
