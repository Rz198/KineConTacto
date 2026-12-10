import { useUnreadMessages } from '@/features/chat/hooks'
import { useAlertSummary } from '@/features/kinesiologo/alerts/hooks'
import { paths } from '@/routes/paths'
import type { Role } from '@/types'

/** Indicadores del menú: mensajes sin leer y, para el kinesiólogo, alertas pendientes. */
export function useNavBadges(role: Role): Record<string, number> {
  const unread = useUnreadMessages()
  const alerts = useAlertSummary(role === 'kinesiologo')
  const unreadCount = unread.data?.unreadMessages ?? 0
  return role === 'kinesiologo'
    ? { [paths.kine.chat]: unreadCount, [paths.kine.alertas]: alerts.data?.pending ?? 0 }
    : { [paths.paciente.chat]: unreadCount }
}
