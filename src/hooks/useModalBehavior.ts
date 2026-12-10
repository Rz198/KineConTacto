import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Pila de modales abiertos: solo el de arriba procesa Esc y Tab.
const openModals: object[] = []

/**
 * Comportamiento accesible común a diálogos y paneles laterales:
 * Esc cierra, el foco queda dentro (Tab cíclico), se bloquea el scroll de fondo
 * y al cerrar el foco vuelve al elemento que lo tenía antes.
 */
export function useModalBehavior(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
): void {
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const token = {}
    openModals.push(token)
    const previouslyFocused = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ;(initialFocusRef?.current ?? containerRef.current)?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (openModals[openModals.length - 1] !== token) return
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !containerRef.current) return
      const items = Array.from(containerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) {
        event.preventDefault()
        return
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      const index = openModals.indexOf(token)
      if (index >= 0) openModals.splice(index, 1)
      document.body.style.overflow = previousOverflow
      previouslyFocused?.focus()
    }
  }, [open, containerRef, initialFocusRef])
}
