import { useId } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { getPainLevel } from '@/lib/pain'

interface PainScaleProps {
  value: number | null
  onChange: (value: number) => void
  error?: string
  /** Pregunta que se muestra sobre la escala; por defecto, la de después de un ejercicio. */
  legend?: string
}

/** Escala numérica de dolor (EVA, 0–10) con botones grandes. Es un grupo de opciones: se maneja con flechas. */
export function PainScale({ value, onChange, error, legend = '¿Cuánto dolor sentiste al terminar?' }: PainScaleProps) {
  const name = useId()
  const errorId = `${name}-error`
  const level = value === null ? null : getPainLevel(value)

  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="text-sm font-semibold text-brand-900">{legend}</legend>
      <p className="mt-1 text-sm text-ink-soft">
        Escala de dolor (EVA): 0 es sin dolor y 10 es el peor dolor que puedas imaginar.
      </p>
      <div className="mt-3 grid grid-cols-6 gap-2">
        {Array.from({ length: 11 }, (_, n) => (
          <label key={n} className="relative">
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="peer sr-only"
            />
            <span
              className={cn(
                'flex min-h-12 cursor-pointer items-center justify-center rounded-xl border text-base font-bold transition-colors',
                'border-line bg-white text-brand-900 hover:border-brand-600 hover:bg-mint-50',
                'peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600',
              )}
            >
              {n}
            </span>
          </label>
        ))}
      </div>
      {level && (
        <p className="mt-2 text-sm font-semibold text-ink" aria-live="polite">
          {value}/10 · {level.label}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </fieldset>
  )
}
