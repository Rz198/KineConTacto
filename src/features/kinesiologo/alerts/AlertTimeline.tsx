import { ArrowRight } from 'lucide-react'
import { formatDateTime, formatShortDate } from '@/lib/format'
import { alertActionLabels, alertStatusLabels, type AlertAction } from '@/types/alert'

/** Registro de todo lo hecho con la alerta. Es historial: no se edita ni se borra. */
export function AlertTimeline({ actions }: { actions: AlertAction[] }) {
  if (actions.length === 0) {
    return <p className="text-sm text-ink-soft">Aún no hay acciones registradas.</p>
  }
  return (
    <ol className="flex flex-col gap-4" aria-label="Registro de acciones">
      {actions.map((entry) => (
        <li key={entry.id} className="relative border-l-2 border-line pl-4">
          <span aria-hidden="true" className="absolute -left-[5px] top-1.5 size-2 rounded-full bg-brand-600" />
          <p className="text-sm font-bold text-brand-900">{alertActionLabels[entry.kind]}</p>
          <p className="text-xs text-ink-soft">
            <time dateTime={entry.at}>{formatDateTime(entry.at)}</time> · {entry.byName}
          </p>
          {entry.note !== alertActionLabels[entry.kind] + '.' && (
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">{entry.note}</p>
          )}
          {(entry.destination || entry.date || (entry.fromStatus && entry.toStatus)) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
              {entry.destination && <span>Destino: {entry.destination}</span>}
              {entry.date && <span>{entry.kind === 'control' ? 'Control' : 'Hasta'}: {formatShortDate(entry.date)}</span>}
              {entry.fromStatus && entry.toStatus && (
                <span className="inline-flex items-center gap-1">
                  {alertStatusLabels[entry.fromStatus]}
                  <ArrowRight className="size-3" aria-hidden="true" />
                  {alertStatusLabels[entry.toStatus]}
                </span>
              )}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}
