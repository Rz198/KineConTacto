import { Check } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import type { InPersonSession } from '@/types/progress'

interface SessionsGridProps {
  sessions: InPersonSession[]
  /** Sesión elegida para filtrar los ejercicios; null muestra todos. */
  selected: number | null
  onSelect: (number: number | null) => void
}

/** Las sesiones del plan. Tocar una filtra los ejercicios de abajo; volver a tocarla (o «Todos») quita el filtro. */
export function SessionsGrid({ sessions, selected, onSelect }: SessionsGridProps) {
  return (
    <section aria-labelledby="sesiones-plan">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="sesiones-plan" className="text-base font-bold text-brand-900">
          Sesiones del plan
        </h2>
        <button
          type="button"
          aria-pressed={selected === null}
          onClick={() => onSelect(null)}
          className={cn(
            'inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold',
            selected === null
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-line bg-white text-brand-900 hover:border-brand-600',
          )}
        >
          Todos
        </button>
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {sessions.map((session) => {
          const isSelected = selected === session.number
          return (
            <li key={session.number}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(isSelected ? null : session.number)}
                className={cn(
                  'flex h-full min-h-20 w-full flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors',
                  isSelected ? 'border-brand-600 bg-mint-50 ring-2 ring-brand-600' : 'border-line bg-white hover:border-brand-600',
                  session.status === 'futura' && !isSelected && 'bg-canvas',
                )}
              >
                <span className="flex w-full items-center justify-between">
                  <span
                    className={cn(
                      'flex size-7 items-center justify-center rounded-full text-sm font-bold',
                      session.status === 'completada' && 'bg-leaf-600 text-white',
                      session.status === 'proxima' && 'bg-brand-600 text-white',
                      session.status === 'futura' && 'border border-line bg-white text-ink-soft',
                    )}
                  >
                    {session.status === 'completada' ? (
                      <>
                        <Check className="size-4" aria-hidden="true" />
                        <span className="sr-only">Sesión {session.number}, completada</span>
                      </>
                    ) : (
                      session.number
                    )}
                  </span>
                  {session.status === 'proxima' && <Badge tone="info">Próxima</Badge>}
                </span>
                <span className="text-xs font-semibold leading-snug text-brand-900">{session.title}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
