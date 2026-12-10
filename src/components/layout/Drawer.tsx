import { useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useModalBehavior } from '@/hooks/useModalBehavior'
import { cn } from '@/lib/cn'

interface DrawerProps {
  open: boolean
  onClose: () => void
  /** Nombre accesible del diálogo. */
  label: string
  children: ReactNode
  className?: string
}

/** Panel lateral accesible (Esc, foco atrapado, scroll bloqueado) para el menú en pantallas pequeñas. */
export function Drawer({ open, onClose, label, children, className }: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  useModalBehavior(open, panelRef, onClose)

  if (!open) return null

  return (
    <div className={cn('fixed inset-0 z-40', className)}>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Cerrar menú"
        className="absolute inset-0 bg-brand-900/40"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl outline-none"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú"
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-mint-50"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>
  )
}
