import { useId, useRef, type ReactNode, type RefObject } from 'react'
import { useModalBehavior } from '@/hooks/useModalBehavior'

interface DialogProps {
  open: boolean
  /** Se llama con Esc. Para diálogos que exigen decidir, que sea la opción segura. */
  onClose: () => void
  title: string
  children: ReactNode
  /** Botones de acción, alineados a la derecha en pantallas amplias. */
  actions?: ReactNode
  /** "alertdialog" para avisos que interrumpen y exigen una respuesta. */
  role?: 'dialog' | 'alertdialog'
  /** Elemento que recibe el foco al abrir (por defecto, el propio diálogo). */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Panel más ancho (para contenido como un video). */
  wide?: boolean
}

/** Diálogo modal accesible: foco atrapado, Esc, scroll bloqueado y fondo inerte. */
export function Dialog({ open, onClose, title, children, actions, role = 'dialog', initialFocusRef, wide = false }: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const bodyId = useId()
  useModalBehavior(open, panelRef, onClose, initialFocusRef)

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-brand-900/50" />
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className={`relative max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-xl outline-none ${wide ? 'max-w-2xl' : 'max-w-md'}`}
      >
        <h2 id={titleId} className="text-xl font-bold text-brand-900">
          {title}
        </h2>
        <div id={bodyId} className="mt-3 text-sm leading-relaxed text-ink-soft">
          {children}
        </div>
        {actions && <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{actions}</div>}
      </div>
    </div>
  )
}
