import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/authStore'
import type { Role } from '@/types'
import { paths } from './paths'

/**
 * Guardia de rutas por rol.
 * - Sin sesión → login (recordando a dónde quería ir).
 * - Con sesión pero rol incorrecto → pantalla de acceso denegado.
 * Un paciente nunca ve rutas del kinesiólogo y viceversa. Esto es protección de
 * interfaz: el backend debe aplicar el mismo control en cada petición.
 */
export function RequireRole({ role }: { role: Role }) {
  const user = useAuthStore((state) => state.user)
  const notice = useAuthStore((state) => state.notice)
  const location = useLocation()

  // Tras un cierre voluntario no se recuerda la ruta; si la sesión venció, sí (se vuelve donde estaba).
  if (!user) return <Navigate to={paths.login} replace state={notice === 'logout' ? undefined : { from: location.pathname }} />
  if (user.role !== role) return <Navigate to={paths.accessDenied} replace />
  return <Outlet />
}
