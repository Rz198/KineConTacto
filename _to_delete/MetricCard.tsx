import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

interface MetricCardProps {
  icon: LucideIcon
  label: string
  /** Valor principal, grande. */
  value: ReactNode
  /** Texto de apoyo bajo el valor. */
  caption?: ReactNode
  children?: ReactNode
  className?: string
}

/** Tarjeta de una métrica: ícono + etiqueta, valor destacado y detalle. */
export function MetricCard({ icon: Icon, label, value, caption, children, className }: MetricCardProps) {
  return (
    <Card className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
        <Icon className="size-[18px] text-brand-600" aria-hidden="true" />
        {label}
      </div>
      <p className="text-3xl font-bold tracking-tight text-brand-900">{value}</p>
      {caption && <p className="text-sm text-ink-soft">{caption}</p>}
      {children}
    </Card>
  )
}
