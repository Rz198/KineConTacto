import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { env } from '@/lib/env'
import { refreshSession } from '@/services/authService'
import { setUnauthorizedHandler } from '@/services/http'
import { useAuthStore } from './authStore'
import { endSession } from './session'
import { useIdleTimeout } from './useIdleTimeout'

/**
 * Vigila la sesión mientras la app está abierta:
 *  - Si cualquier petición recibe 401 (sesión vencida en el servidor) → cierra la sesión local.
 *  - Si hay inactividad prolongada → avisa y luego cierra la sesión (protege datos clínicos
 *    en equipos compartidos).
 */
export function SessionManager() {
  const hasUser = useAuthStore((state) => state.user !== null)

  useEffect(() => {
    setUnauthorizedHandler(() => endSession('expired'))
    return () => setUnauthorizedHandler(null)
  }, [])

  // El guardián solo existe mientras hay sesión: su estado se reinicia con cada inicio de sesión.
  return hasUser ? <IdleGuard /> : null
}

function IdleGuard() {
  const idleMs = env.idleTimeoutMinutes * 60_000
  const warningMs = Math.min(60_000, idleMs / 2)
  const continueButton = useRef<HTMLButtonElement>(null)

  const { secondsLeft, reset } = useIdleTimeout({
    idleMs,
    warningMs,
    onTimeout: () => endSession('idle'),
  })

  async function keepSessionAlive() {
    reset()
    try {
      await refreshSession() // renueva la sesión del servidor; si ya venció, el 401 cierra la sesión
    } catch {
      // Un fallo de red no cierra la sesión: el conteo local ya se reinició.
    }
  }

  return (
    <Dialog
      open={secondsLeft !== null}
      role="alertdialog"
      title="¿Sigues ahí?"
      onClose={() => void keepSessionAlive()}
      initialFocusRef={continueButton}
      actions={
        <>
          <Button variant="outline" onClick={() => endSession('logout')}>
            Cerrar sesión
          </Button>
          <Button ref={continueButton} onClick={() => void keepSessionAlive()}>
            Continuar sesión
          </Button>
        </>
      }
    >
      <p>
        Por tu seguridad cerraremos tu sesión en <strong className="text-brand-900">{secondsLeft} segundos</strong> por
        inactividad.
      </p>
    </Dialog>
  )
}
