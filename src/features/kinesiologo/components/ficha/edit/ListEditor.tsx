import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CircleAlert, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import type { FieldErrors } from '@/types/recordEdit'

/** Elemento de una lista en edición. La `key` no cambia aunque se agreguen o quiten filas (así no se pierde el foco). */
export interface DraftItem {
  key: string
  text: string
}

let counter = 0
export function newDraftItem(text = ''): DraftItem {
  counter += 1
  return { key: `item-${counter}`, text }
}
export const toDraftItems = (items: string[]): DraftItem[] => items.map((text) => newDraftItem(text))
export const draftTexts = (items: DraftItem[]): string[] => items.map((item) => item.text)

interface ListEditorProps {
  legend: string
  /** Nombre de cada elemento en singular y con mayúscula inicial: "Antecedente", "Precaución". */
  itemLabel: string
  addLabel: string
  items: DraftItem[]
  onChange: (items: DraftItem[]) => void
  errors: FieldErrors
  /** Prefijo de los errores: "background" → "background.2" para la fila 3 y "background" para toda la lista. */
  errorKey: string
  max: number
  /** Ícono decorativo a la izquierda de cada fila (por ejemplo, el triángulo de advertencia). */
  leadingIcon?: ReactNode
  placeholder?: string
  emptyText: string
  className?: string
}

/** Lista de textos editable: agregar, editar y eliminar elementos. */
export function ListEditor({
  legend,
  itemLabel,
  addLabel,
  items,
  onChange,
  errors,
  errorKey,
  max,
  leadingIcon,
  placeholder,
  emptyText,
  className,
}: ListEditorProps) {
  const baseId = useId()
  const focusKey = useRef<string | null>(null)
  const listError = errors[errorKey]

  // Tras agregar una fila, el foco pasa a ella para seguir escribiendo.
  useEffect(() => {
    if (!focusKey.current) return
    document.getElementById(`${baseId}-${focusKey.current}`)?.focus()
    focusKey.current = null
  }, [items, baseId])

  function add() {
    const item = newDraftItem()
    focusKey.current = item.key
    onChange([...items, item])
  }

  return (
    <fieldset className={className}>
      <legend className="text-sm font-semibold text-brand-900">{legend}</legend>
      {items.length === 0 && <p className="mt-2 text-sm text-ink-soft">{emptyText}</p>}
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((item, index) => (
          <li key={item.key} className="flex items-start gap-2">
            {leadingIcon && <span className="mt-3.5 shrink-0">{leadingIcon}</span>}
            <TextField
              id={`${baseId}-${item.key}`}
              hideLabel
              label={`${itemLabel} ${index + 1}`}
              className="min-w-0 flex-1"
              value={item.text}
              placeholder={placeholder}
              error={errors[`${errorKey}.${index}`]}
              onChange={(event) =>
                onChange(items.map((current) => (current.key === item.key ? { ...current, text: event.target.value } : current)))
              }
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Quitar ${itemLabel.toLowerCase()} ${index + 1}`}
              onClick={() => onChange(items.filter((current) => current.key !== item.key))}
            >
              <Trash2 className="size-5" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {listError && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-danger-700">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {listError}
        </p>
      )}
      <Button variant="soft" className="mt-3" onClick={add} disabled={items.length >= max}>
        <Plus className="size-4" aria-hidden="true" />
        {addLabel}
      </Button>
    </fieldset>
  )
}
