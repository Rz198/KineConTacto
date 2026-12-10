import { endSession } from './session'

/** Cierre de sesión voluntario. RequireRole se encarga de llevar al login. */
export function useLogout(): () => void {
  return () => endSession('logout')
}
