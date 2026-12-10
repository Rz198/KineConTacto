import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/authStore'
import { homeByRole, paths } from './paths'

/** "/" lleva a cada usuario a su espacio, o al login si no hay sesión. */
export function RootRedirect() {
  const user = useAuthStore((state) => state.user)
  return <Navigate to={user ? homeByRole[user.role] : paths.login} replace />
}
