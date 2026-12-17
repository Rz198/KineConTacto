import type { Role } from './index'

/**
 * Soporte: reportes de errores que escriben el kinesiólogo y el paciente.
 * El administrador de la plataforma (software aparte) los asigna, los avanza y los cierra dejando una resolución.
 */

export type TicketCategory = 'aplicacion' | 'camara' | 'videos' | 'chat' | 'alertas' | 'cuenta' | 'datos' | 'otro'

/** Qué tanto afecta el problema. Lo elige quien reporta; el administrador puede ajustarlo. */
export type TicketPriority = 'baja' | 'media' | 'alta'

/** abierto = recibido, sin trabajo iniciado · en-proceso = alguien lo está revisando · cerrado = con resolución. */
export type TicketStatus = 'abierto' | 'en-proceso' | 'cerrado'

export type TicketEventKind = 'creado' | 'asignado' | 'estado' | 'comentario' | 'cerrado'

/** Cada cosa que le pasa al ticket queda aquí; es historial y no se borra. */
export interface TicketEvent {
  id: string
  at: string
  kind: TicketEventKind
  byName: string
  byRole: Role | 'administrador'
  /** Comentario, motivo o resolución. */
  note: string
  fromStatus: TicketStatus | null
  toStatus: TicketStatus | null
  /** Nombre de la persona asignada (solo en «asignado»). */
  assignee: string | null
}

export interface SupportTicket {
  /** Código visible, por ejemplo TCK-0007. */
  id: string
  /** Solicitante: quien escribió el reporte. */
  requesterId: string
  requesterName: string
  requesterRole: Role
  category: TicketCategory
  priority: TicketPriority
  /** Resumen corto (se ve en la lista). */
  subject: string
  description: string
  status: TicketStatus
  /** Responsable: quien del equipo de soporte lo atiende. null = aún sin asignar. */
  assigneeName: string | null
  /** Fecha y hora ISO de creación. */
  createdAt: string
  /** Última vez que algo cambió. */
  updatedAt: string
  closedAt: string | null
  /** Obligatoria al cerrar. */
  resolution: string | null
  /** El equipo de soporte hizo algo que el solicitante todavía no ve. */
  hasUpdate: boolean
  /** Más antigua primero. */
  events: TicketEvent[]
}

export type TicketStatusFilter = 'abiertos' | 'todos' | TicketStatus

export interface TicketFilters {
  status: TicketStatusFilter
  category: TicketCategory | 'todas'
}

export interface TicketInput {
  category: TicketCategory
  priority: TicketPriority
  subject: string
  description: string
}

export interface TicketSummary {
  /** Tickets propios que siguen sin cerrar. */
  open: number
  /** Tickets propios con novedades del equipo de soporte que aún no abre. */
  updated: number
}

export const ticketCategoryLabels: Record<TicketCategory, string> = {
  aplicacion: 'Error en la aplicación',
  camara: 'Cámara o seguimiento de ejercicios',
  videos: 'Videos',
  chat: 'Chat y mensajes',
  alertas: 'Alertas y notificaciones',
  cuenta: 'Cuenta y acceso',
  datos: 'Datos incorrectos o faltantes',
  otro: 'Otro problema',
}

export const ticketPriorityLabels: Record<TicketPriority, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
}

/** Ayuda para elegir la prioridad sin saber de soporte. */
export const ticketPriorityHints: Record<TicketPriority, string> = {
  baja: 'Es una molestia, pero puedo seguir usando la aplicación.',
  media: 'Me complica usar una función, aunque encuentro cómo seguir.',
  alta: 'No puedo usar una función importante.',
}

export const ticketStatusLabels: Record<TicketStatus, string> = {
  abierto: 'Abierto',
  'en-proceso': 'En proceso',
  cerrado: 'Cerrado',
}

export const ticketEventLabels: Record<TicketEventKind, string> = {
  creado: 'Reporte enviado',
  asignado: 'Responsable asignado',
  estado: 'Cambio de estado',
  comentario: 'Comentario',
  cerrado: 'Ticket cerrado',
}
