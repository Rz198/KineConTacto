import { forwardRef, useId, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: string
  options: SelectOption[]
}

/** Lista desplegable nativa (accesible y cómoda en móvil) con la misma apariencia que TextField. */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, options, className, id, ...rest },
  ref,
) {
  const autoId = useId()
  const selectId = id ?? autoId

  return (
    <div className={className}>
      <label htmlFor={selectId} className="block text-sm font-semibold text-brand-900">
        {label}
      </label>
      <div className="relative mt-2">
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'h-12 w-full appearance-none rounded-xl border border-line bg-white pl-4 pr-10 text-base text-ink transition-colors',
            'hover:border-leaf-300 focus-visible:border-brand-600',
          )}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
      </div>
    </div>
  )
})
