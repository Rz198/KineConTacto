import { useQuery } from '@tanstack/react-query'
import { getAlertSummary } from '@/services/alertService'
import type { AlertFilters } from '@/types/alert'

export const alertKeys = {
  list: (filters: AlertFilters) => ['alerts', 'list', filters] as const,
  detail: (alertId: string) => ['alerts', 'detail', alertId] as const,
  summary: ['alerts', 'summary'] as const,
  reminders: ['alerts', 'reminders'] as const,
}

/** Conteos de la bandeja (para el indicador del menú y las tarjetas de resumen). */
export function useAlertSummary(enabled = true) {
  return useQuery({ queryKey: alertKeys.summary, queryFn: getAlertSummary, refetchInterval: 20_000, staleTime: 10_000, enabled })
}
