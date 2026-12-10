import { useEffect, type ReactNode } from 'react'
import { LoadingState } from '@/components/ui/StateViews'
import { restoreSession } from '@/services/authService'
import { useAuthStore } from './authStore'

/**
 * Antes de mostrar cualquier ruta, intenta restaurar la sesión existente
 * (con la API real: la cookie HttpOnly → GET /auth/me). Así recargar la página
 * (F5) no obliga a volver a iniciar sesión, y las rutas protegidas no parpadean
 * hacia el login mientras se verifica.
 */
export function SessionBootstrap({ children }: { children: ReactNode }) {
  const status = useAuthStore((state) => state.status)

  useEffect(() => {
    let cancelled = false
    restoreSession()
      .then((user) => {
        if (!cancelled) useAuthStore.getState().finishRestore(user)
      })
      .catch(() => {
        if (!cancelled) useAuthStore.getState().finishRestore(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (status === 'checking') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas">
        <LoadingState label="Cargando tu sesión…" />
      </div>
    )
  }

  return <>{children}</>
}
