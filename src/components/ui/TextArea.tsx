import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  /** Oculta la etiqueta a la vista pero la mantiene para lectores de pantalla. */
  hideLabel?: boolean
  error?: string
  hint?: string
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hideLabel = false, error, hint, className, id, rows = 3, ...rest },
  ref,
) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const hintId = `${fieldId}-hint`
  const errorId = `${fieldId}-error`
  const showHint = Boolean(hint) && !error

  return (
    <div className={className}>
      <label htmlFor={fieldId} className={cn('block text-sm font-semibold text-brand-900', hideLabel && 'sr-only')}>
        {label}
      </label>
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : showHint ? hintId : undefined}
        className={cn(
          'w-full resize-y rounded-xl border bg-white px-4 py-3 text-base leading-relaxed text-ink transition-colors',
          !hideLabel && 'mt-2',
          'focus-visible:border-brand-600',
          error ? 'border-danger-500' : 'border-line hover:border-leaf-300',
          'disabled:cursor-not-allowed disabled:bg-canvas disabled:text-ink-soft',
        )}
        {...rest}
      />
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
