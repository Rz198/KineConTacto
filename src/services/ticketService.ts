import { env } from '@/lib/env'
import type { SupportTicket, TicketFilters, TicketInput, TicketSummary } from '@/types/ticket'
import { http } from './http'

/**
 * Soporte: reportes de errores del kinesiólogo y del paciente. Cada persona ve y escribe SOLO sus propios tickets
 * (el servidor lo aplica con la sesión; el identificador de otra persona responde 404).
 *
 * Asignar, cambiar el estado y cerrar con una resolución lo hace el administrador desde el panel de la plataforma
 * (software aparte). Contrato sugerido para ese panel, que este frontend no usa:
 *   GET   /admin/tickets · PATCH /admin/tickets/:id { assigneeId?, status?, priority? }
 *   POST  /admin/tickets/:id/close { resolution }   → 422 si no hay resolución · 409 si ya estaba cerrado
 */

export async function listTickets(filters: TicketFilters): Promise<SupportTicket[]> {
  if (env.useMocks) {
    const { mockListTickets } = await import('./mock/tickets')
    return mockListTickets(filters)
  }
  // TODO: conectar con API
  const query = new URLSearchParams({ status: filters.status, category: filters.category })
  return http.get<SupportTicket[]>(`/me/tickets?${query.toString()}`)
}

export async function getTicket(ticketId: string): Promise<SupportTicket> {
  if (env.useMocks) {
    const { mockGetTicket } = await import('./mock/tickets')
    return mockGetTicket(ticketId)
  }
  // TODO: conectar con API
  return http.get<SupportTicket>(`/me/tickets/${encodeURIComponent(ticketId)}`)
}

/** Crea el ticket. El solicitante y la fecha los fija el servidor, nunca el cliente. */
export async function createTicket(input: TicketInput): Promise<SupportTicket> {
  if (env.useMocks) {
    const { mockCreateTicket } = await import('./mock/tickets')
    return mockCreateTicket(input)
  }
  // TODO: conectar con API
  return http.post<SupportTicket>('/me/tickets', input)
}

/** Agrega información al ticket mientras sigue abierto. 409 si ya está cerrado. */
export async function addTicketComment(ticketId: string, text: string): Promise<SupportTicket> {
  if (env.useMocks) {
    const { mockAddTicketComment } = await import('./mock/tickets')
    return mockAddTicketComment(ticketId, text)
  }
  // TODO: conectar con API
  return http.post<SupportTicket>(`/me/tickets/${encodeURIComponent(ticketId)}/comments`, { text })
}

/** El solicitante abrió el ticket: se apagan las novedades pendientes. */
export async function markTicketSeen(ticketId: string): Promise<void> {
  if (env.useMocks) {
    const { mockMarkTicketSeen } = await import('./mock/tickets')
    return mockMarkTicketSeen(ticketId)
  }
  // TODO: conectar con API
  await http.post<unknown>(`/me/tickets/${encodeURIComponent(ticketId)}/seen`, {})
}

export async function getTicketSummary(): Promise<TicketSummary> {
  if (env.useMocks) {
    const { mockGetTicketSummary } = await import('./mock/tickets')
    return mockGetTicketSummary()
  }
  // TODO: conectar con API
  return http.get<TicketSummary>('/me/tickets/summary')
}
