import { useUnreadMessages } from '@/features/chat/hooks'
import { useAlertSummary } from '@/features/kinesiologo/alerts/hooks'
import { useTicketSummary } from '@/features/soporte/hooks'
import { paths } from '@/routes/paths'
import type { Role } from '@/types'

/** Indicadores del menú: mensajes sin leer, novedades de soporte y, para el kinesiólogo, alertas pendientes. */
export function useNavBadges(role: Role): Record<string, number> {
  const unread = useUnreadMessages()
  const alerts = useAlertSummary(role === 'kinesiologo')
  const tickets = useTicketSummary()
  const unreadCount = unread.data?.unreadMessages ?? 0
  const ticketUpdates = tickets.data?.updated ?? 0
  return role === 'kinesiologo'
    ? { [paths.kine.chat]: unreadCount, [paths.kine.alertas]: alerts.data?.pending ?? 0, [paths.kine.soporte]: ticketUpdates }
    : { [paths.paciente.chat]: unreadCount, [paths.paciente.soporte]: ticketUpdates }
}
