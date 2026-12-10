import { CircleCheck, TriangleAlert, Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { LiveFeedback, LiveState } from '@/features/vision/analyzer'

const tones = {
  info: { box: 'bg-white text-brand-900 border-line', icon: Info },
  good: { box: 'bg-leaf-50 text-leaf-700 border-leaf-300', icon: CircleCheck },
  warn: { box: 'bg-warn-50 text-warn-800 border-warn-300', icon: TriangleAlert },
} as const

/** Mensaje principal durante el ejercicio: grande, corto y con ícono (no depende solo del color). */
export function FeedbackBanner({ feedback }: { feedback: LiveFeedback }) {
  const { box, icon: Icon } = tones[feedback.tone]
  return (
    <div className={cn('flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-base font-semibold', box)}>
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <p>{feedback.message}</p>
    </div>
  )
}

interface GaugeProps {
  label: string
  unit: string
  value: number | null
  target: number
}

/** Barra de avance del movimiento hacia el objetivo. */
export function MovementGauge({ label, unit, value, target }: GaugeProps) {
  const safe = value ?? 0
  const pct = Math.max(0, Math.min(100, (safe / Math.max(1, target)) * 100))
  const reached = safe >= target
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className="font-semibold text-brand-900">{label}</span>
        <span className="text-ink-soft">
          {Math.round(safe)}
          {unit} / {target}
          {unit}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.round(Math.min(safe, target))}
        aria-valuetext={`${Math.round(safe)}${unit} de ${target}${unit}`}
        className="h-3 overflow-hidden rounded-full bg-mint-100"
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-100', reached ? 'bg-leaf-600' : 'bg-brand-600')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function SetRepCounter({ state, repsPerSet, sets }: { state: LiveState; repsPerSet: number; sets: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 text-center">
      <div className="rounded-xl bg-mint-50 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Serie</p>
        <p className="text-2xl font-bold text-brand-900">
          {state.setIndex}
          <span className="text-base font-semibold text-ink-soft"> de {sets}</span>
        </p>
      </div>
      <div className="rounded-xl bg-mint-50 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Repeticiones</p>
        <p className="text-2xl font-bold text-brand-900">
          {state.repsInSet}
          <span className="text-base font-semibold text-ink-soft"> de {repsPerSet}</span>
        </p>
      </div>
    </div>
  )
}
