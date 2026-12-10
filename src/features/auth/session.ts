import { queryClient } from '@/app/queryClient'
import { logout } from '@/services/authService'
import { useAuthStore, type SessionNotice } from './authStore'

/**
 * Termina la sesión del usuario: la única función que lo hace (cierre voluntario,
 * sesión vencida por 401 o inactividad).
 *
 * Orden deliberado:
 *  1. Primero se limpia el estado local → la interfaz sale de inmediato y
 *     RequireRole lleva al login. Así un 401 durante el cierre no provoca bucles.
 *  2. Se vacía la caché de datos (nada clínico queda en memoria).
 *  3. Se avisa al servidor para invalidar la sesión; si falla, no importa.
 */
export function endSession(notice: SessionNotice): void {
  const { user, endSession: clearLocalSession } = useAuthStore.getState()
  if (!user) return // ya no hay sesión: evita ejecutar el cierre dos veces
  clearLocalSession(notice)
  queryClient.clear()
  void logout().catch(() => undefined)
}
