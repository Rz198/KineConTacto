import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  /** Oculta la etiqueta a la vista pero la mantiene para lectores de pantalla (filas de una lista, por ejemplo). */
  hideLabel?: boolean
  /** Mensaje de error, mostrado junto al campo (con ícono, no solo color). */
  error?: string
  hint?: string
  /** Elemento a la derecha dentro del campo (ej.: botón mostrar/ocultar). */
  endAdornment?: ReactNode
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, hideLabel = false, error, hint, endAdornment, className, id, ...rest },
  ref,
) {
  const autoId = useId()
  const inputId = id ?? autoId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const showHint = Boolean(hint) && !error
  const describedBy = error ? errorId : showHint ? hintId : undefined

  return (
    <div className={className}>
      <label htmlFor={inputId} className={cn('block text-sm font-semibold text-brand-900', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className={cn('relative', !hideLabel && 'mt-2')}>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-12 w-full rounded-xl border bg-white px-4 text-base text-ink transition-colors',
            'focus-visible:border-brand-600',
            error ? 'border-danger-500' : 'border-line hover:border-leaf-300',
            'disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft',
            endAdornment && 'pr-12',
          )}
          {...rest}
        />
        {endAdornment && <div className="absolute inset-y-0 right-1 flex items-center">{endAdornment}</div>}
      </div>
      {showHint && (
        <p id={hintId} className="mt-2 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  )
})
