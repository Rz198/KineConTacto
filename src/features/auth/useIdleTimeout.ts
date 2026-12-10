import { useCallback, useEffect, useRef, useState } from 'react'

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove', 'kc:activity'] as const

/**
 * Avisa que el usuario sigue activo aunque no toque la pantalla (por ejemplo, mientras hace un
 * ejercicio frente a la cámara). Quien lo use debe acotar el tiempo en que lo llama.
 */
export function reportActivity(): void {
  window.dispatchEvent(new Event('kc:activity'))
}

interface UseIdleTimeoutOptions {
  /** Milisegundos sin actividad antes de cerrar la sesión. */
  idleMs: number
  /** Cuánto antes del cierre se avisa al usuario. */
  warningMs: number
  onTimeout: () => void
}

interface UseIdleTimeoutResult {
  /** Segundos que faltan para el cierre; null mientras no se está mostrando el aviso. */
  secondsLeft: number | null
  /** El usuario confirma que sigue ahí: reinicia el conteo. */
  reset: () => void
}

/**
 * Detecta inactividad del usuario. Usa marcas de tiempo (no un temporizador largo),
 * así sigue siendo exacto si el computador se suspende o la pestaña queda en segundo plano.
 * Una vez mostrado el aviso, la actividad ya no lo cancela: hay que confirmar explícitamente.
 */
export function useIdleTimeout({ idleMs, warningMs, onTimeout }: UseIdleTimeoutOptions): UseIdleTimeoutResult {
  const lastActivity = useRef(Date.now())
  const warningShown = useRef(false)
  const onTimeoutRef = useRef(onTimeout)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  useEffect(() => {
    onTimeoutRef.current = onTimeout
  })

  const reset = useCallback(() => {
    lastActivity.current = Date.now()
    warningShown.current = false
    setSecondsLeft(null)
  }, [])

  useEffect(() => {
    function markActivity() {
      if (!warningShown.current) lastActivity.current = Date.now()
    }

    function check() {
      const idle = Date.now() - lastActivity.current
      if (idle >= idleMs) {
        onTimeoutRef.current()
        return
      }
      if (idle >= idleMs - warningMs) {
        warningShown.current = true
        setSecondsLeft(Math.ceil((idleMs - idle) / 1000))
      }
    }

    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, markActivity, { passive: true })
    document.addEventListener('visibilitychange', check)
    const intervalId = window.setInterval(check, 1000)

    return () => {
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, markActivity)
      document.removeEventListener('visibilitychange', check)
      window.clearInterval(intervalId)
    }
  }, [idleMs, warningMs])

  return { secondsLeft, reset }
}
