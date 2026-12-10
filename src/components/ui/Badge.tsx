import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

const tones: Record<BadgeTone, string> = {
  success: 'border-leaf-300 bg-leaf-50 text-leaf-700',
  warning: 'border-warn-300 bg-warn-50 text-warn-800',
  danger: 'border-danger-500/40 bg-danger-50 text-danger-700',
  info: 'border-brand-600/30 bg-mint-50 text-brand-700',
  neutral: 'border-line bg-white text-ink-soft',
}

interface BadgeProps {
  tone?: BadgeTone
  /** Ícono opcional: refuerza el significado sin depender solo del color. */
  icon?: LucideIcon
  children: ReactNode
  className?: string
}

export function Badge({ tone = 'neutral', icon: Icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </span>
  )
}
