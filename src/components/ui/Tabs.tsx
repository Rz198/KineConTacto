import { useId, type KeyboardEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface TabItem {
  id: string
  label: string
  icon?: LucideIcon
  /** Dato breve junto al nombre (por ejemplo, una cantidad). */
  badge?: ReactNode
}

interface TabsProps {
  /** Nombre accesible del grupo de pestañas. */
  label: string
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  /** Contenido de la pestaña activa. */
  children: ReactNode
}

/**
 * Pestañas accesibles (patrón WAI-ARIA): flechas, Inicio y Fin cambian de pestaña,
 * solo la activa entra en el orden de Tab y el panel queda asociado a su pestaña.
 */
export function Tabs({ label, items, value, onChange, children }: TabsProps) {
  const base = useId()
  const tabId = (id: string) => `${base}-tab-${id}`
  const panelId = `${base}-panel`

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = items.findIndex((item) => item.id === value)
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % items.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else return
    event.preventDefault()
    const target = items[next]
    if (!target) return
    onChange(target.id)
    document.getElementById(tabId(target.id))?.focus()
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="relative flex gap-1 overflow-x-auto border-b border-line"
      >
        {items.map((item) => {
          const selected = item.id === value
          const Icon = item.icon
          return (
            <button
              key={item.id}
              id={tabId(item.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              className={cn(
                'flex h-12 shrink-0 items-center gap-2 border-b-4 px-4 text-sm font-semibold transition-colors',
                selected
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-ink-soft hover:bg-mint-50 hover:text-brand-900',
              )}
            >
              {Icon && <Icon className="size-[18px]" aria-hidden="true" />}
              {item.label}
              {item.badge}
            </button>
          )
        })}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={tabId(value)} tabIndex={0} className="pt-6 outline-offset-4">
        {children}
      </div>
    </div>
  )
}
