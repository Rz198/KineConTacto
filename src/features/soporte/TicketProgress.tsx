import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { TicketStatus } from '@/types/ticket'

const steps: { status: TicketStatus; label: string; help: string }[] = [
  { status: 'abierto', label: 'Recibido', help: 'Tu reporte llegó a soporte.' },
  { status: 'en-proceso', label: 'En proceso', help: 'Alguien del equipo lo está revisando.' },
  { status: 'cerrado', label: 'Cerrado', help: 'Soporte dejó una resolución.' },
]

const order: Record<TicketStatus, number> = { abierto: 0, 'en-proceso': 1, cerrado: 2 }

/** Avance del ticket en tres pasos. El paso actual lleva texto y ícono, no solo color. */
export function TicketProgress({ status }: { status: TicketStatus }) {
  const current = order[status]
  return (
    <ol aria-label="Avance del ticket" className="grid grid-cols-3 gap-2">
      {steps.map((step, index) => {
        const done = index < current || status === 'cerrado'
        const active = index === current && status !== 'cerrado'
        return (
          <li key={step.status} aria-current={index === current ? 'step' : undefined} className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold',
                  done ? 'border-brand-600 bg-brand-600 text-white' : active ? 'border-brand-600 bg-mint-50 text-brand-700' : 'border-line bg-white text-ink-soft',
                )}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : index + 1}
              </span>
              <span aria-hidden="true" className={cn('h-0.5 flex-1 rounded', index < 2 ? (index < current ? 'bg-brand-600' : 'bg-line') : 'hidden')} />
            </div>
            <div>
              <p className={cn('text-sm font-bold', done || active ? 'text-brand-900' : 'text-ink-soft')}>
                {step.label}
                <span className="sr-only">{done ? ' (listo)' : active ? ' (paso actual)' : ' (pendiente)'}</span>
              </p>
              <p className="hidden text-xs text-ink-soft sm:block">{step.help}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
