import { cn } from '@/lib/cn'

function clamp(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)))
}

interface ProgressRingProps {
  /** Porcentaje 0–100. */
  value: number
  label?: string
  className?: string
}

/** Anillo de progreso (como el de la referencia). El número siempre acompaña al color. */
export function ProgressRing({ value, label = 'completado', className }: ProgressRingProps) {
  const pct = clamp(value)
  return (
    <div
      role="img"
      aria-label={`${pct}% ${label}`}
      className={cn('relative size-36 shrink-0 rounded-full', className)}
      style={{ background: `conic-gradient(var(--color-leaf-600) ${pct * 3.6}deg, var(--color-mint-100) 0deg)` }}
    >
      <div className="absolute inset-2.5 flex flex-col items-center justify-center rounded-full bg-white">
        <strong className="text-3xl font-bold text-brand-900">{pct}%</strong>
        <span className="text-xs text-ink-soft">{label}</span>
      </div>
    </div>
  )
}

interface ProgressBarProps {
  value: number
  label: string
  className?: string
}

export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const pct = clamp(value)
  return (
    <div className={className}>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="font-semibold text-brand-900">{label}</span>
        <span className="text-ink-soft">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-2.5 overflow-hidden rounded-full bg-mint-100"
      >
        <div className="h-full rounded-full bg-leaf-600 transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
