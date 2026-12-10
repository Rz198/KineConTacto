import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'

const styles: Record<AlertTone, { box: string; icon: LucideIcon }> = {
  info: { box: 'border-brand-600/30 bg-mint-50 text-brand-900', icon: Info },
  success: { box: 'border-leaf-300 bg-leaf-50 text-leaf-700', icon: CircleCheck },
  warning: { box: 'border-warn-300 bg-warn-50 text-warn-800', icon: TriangleAlert },
  danger: { box: 'border-danger-500/40 bg-danger-50 text-danger-700', icon: CircleAlert },
}

interface AlertProps {
  tone?: AlertTone
  title?: string
  children: ReactNode
  className?: string
}

/** Mensaje de estado. Los errores usan role="alert" para que se anuncien al instante. */
export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  const { box, icon: Icon } = styles[tone]
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-xl border p-4 text-sm', box, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-bold">{title}</p>}
        <div className={cn('leading-relaxed', title && 'mt-1')}>{children}</div>
      </div>
    </div>
  )
}
