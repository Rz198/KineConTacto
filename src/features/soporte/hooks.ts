import { useQuery } from '@tanstack/react-query'
import { getTicketSummary } from '@/services/ticketService'
import type { TicketFilters } from '@/types/ticket'

export const ticketKeys = {
  all: ['tickets'] as const,
  list: (filters: TicketFilters) => ['tickets', 'list', filters] as const,
  detail: (ticketId: string) => ['tickets', 'detail', ticketId] as const,
  summary: ['tickets', 'summary'] as const,
}

/** Novedades de mis tickets (para el indicador del menú). */
export function useTicketSummary(enabled = true) {
  return useQuery({ queryKey: ticketKeys.summary, queryFn: getTicketSummary, refetchInterval: 30_000, staleTime: 15_000, enabled })
}
