import { ArrowRight } from 'lucide-react'
import { formatDateTime } from '@/lib/format'
import { ticketEventLabels, ticketStatusLabels, type TicketEvent } from '@/types/ticket'

/** Todo lo que le pasó al ticket, de lo más antiguo a lo más reciente. Es historial: no se edita ni se borra. */
export function TicketTimeline({ events }: { events: TicketEvent[] }) {
  return (
    <ol className="flex flex-col gap-4" aria-label="Historial del ticket">
      {events.map((entry) => (
        <li key={entry.id} className="relative border-l-2 border-line pl-4">
          <span aria-hidden="true" className="absolute -left-[5px] top-1.5 size-2 rounded-full bg-brand-600" />
          <p className="text-sm font-bold text-brand-900">{ticketEventLabels[entry.kind]}</p>
          <p className="text-xs text-ink-soft">
            <time dateTime={entry.at}>{formatDateTime(entry.at)}</time> · {entry.byName}
            {entry.byRole === 'administrador' && !entry.byName.startsWith('Soporte') && ' (soporte)'}
          </p>
          {entry.note && entry.kind !== 'creado' && <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">{entry.note}</p>}
          {entry.fromStatus && entry.toStatus && entry.fromStatus !== entry.toStatus && (
            <p className="mt-1 flex items-center gap-1 text-xs text-ink-soft">
              {ticketStatusLabels[entry.fromStatus]}
              <ArrowRight className="size-3" aria-hidden="true" />
              {ticketStatusLabels[entry.toStatus]}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}
