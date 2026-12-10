import { Link } from 'react-router-dom'
import { CalendarCheck, Check, MessageCircleQuestion, Play } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { formatDayMonth } from '@/lib/format'
import { paths } from '@/routes/paths'
import type { CurrentWeek, WeekRecord } from '@/types/progress'
import {
  adherenciaSemanal,
  avisoSemanal,
  construirSemana,
  diasTranscurridosSemana,
  estadoSemanal,
  etiquetaEstadoSemanal,
  semanaCerradaSinMeta,
  type EstadoSemanal,
} from './calculations'

// Semana completada: verde · Al día: azul · En progreso: azul suave · Necesita retomar: ámbar suave.
const stateTone: Record<EstadoSemanal, BadgeTone> = {
  completada: 'success',
  'al-dia': 'info',
  'en-progreso': 'info',
  'necesita-retomar': 'warning',
}
const stateClass: Partial<Record<EstadoSemanal, string>> = {
  'al-dia': 'border-brand-600 bg-brand-600 text-white',
}

interface WeeklyAdherenceProps {
  week: CurrentWeek
  /** Fecha de hoy (ISO). Se recibe para que el cálculo sea predecible y fácil de probar. */
  today: string
  /** Última semana ya cerrada (para dejar registro amable si no llegó a su meta); null si aún no hay. */
  lastClosedWeek?: WeekRecord | null
  onTogglePlanned: (date: string, planned: boolean) => void
  onConsult: () => void
}

/** Adherencia flexible: lo que cuenta son las rutinas de la semana, no días fijos del calendario. */
export function WeeklyAdherence({ week, today, lastClosedWeek = null, onTogglePlanned, onConsult }: WeeklyAdherenceProps) {
  const completed = week.completedDates.length
  const percent = adherenciaSemanal(completed, week.goal)
  const elapsed = diasTranscurridosSemana(week.weekStart, today)
  const state = estadoSemanal({
    completadas: completed,
    meta: week.goal,
    diasTranscurridos: elapsed,
    diasSinActividad: week.daysSinceActivity,
  })
  const notice = avisoSemanal({ completadas: completed, meta: week.goal, diasRestantes: 8 - elapsed })
  const days = construirSemana(week.weekStart, today, week.completedDates, week.plannedDates)
  const needsRestart = state === 'necesita-retomar'
  const lastWeekShort = lastClosedWeek !== null && semanaCerradaSinMeta(lastClosedWeek)
  const offerRestart = state !== 'completada' && (needsRestart || lastWeekShort)

  return (
    <Card role="region" aria-labelledby="adherencia-semanal">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="adherencia-semanal" className="text-base font-bold text-brand-900">
            Esta semana
          </h2>
          <p className="mt-0.5 text-xs text-ink-soft">
            Meta de tu kinesiólogo: {week.goal} {week.goal === 1 ? 'rutina' : 'rutinas'} por semana · tú eliges qué días
          </p>
        </div>
        <Badge tone={stateTone[state]} className={`shrink-0 whitespace-nowrap ${stateClass[state] ?? ""}`} icon={state === 'completada' ? Check : undefined}>
          {etiquetaEstadoSemanal[state]}
        </Badge>
      </div>

      <p className="mt-4 text-3xl font-bold text-brand-900">
        <span className="mr-2 text-sm font-semibold text-ink-soft">Adherencia semanal:</span>
        {percent}%
      </p>
      <p className="mt-1 text-sm font-semibold text-ink">
        {completed} de {week.goal} rutinas completadas esta semana
      </p>
      <div
        role="progressbar"
        aria-label="Adherencia de esta semana"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-mint-100"
      >
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${percent}%` }} />
      </div>

      <ol aria-label="Días de la semana" className="mt-5 grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const body = (
            <>
              <span className="text-xs font-bold text-ink-soft">{day.letra}</span>
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full border-2 text-sm font-semibold',
                  day.completado && 'border-leaf-600 bg-leaf-600 text-white',
                  !day.completado && day.planeado && 'border-dashed border-brand-600 bg-mint-50 text-brand-700',
                  !day.completado && !day.planeado && 'border-line bg-white text-ink-soft',
                  day.esHoy && !day.completado && 'border-brand-600 text-brand-900',
                )}
              >
                {day.completado ? <Check className="size-5" aria-hidden="true" /> : day.numero}
              </span>
            </>
          )
          const label = `${day.letra} ${day.numero}${day.esHoy ? ', hoy' : ''}: ${
            day.completado ? 'rutina completada' : day.planeado ? 'día planeado' : day.esFuturo ? 'sin planear' : 'sin rutina'
          }`
          return (
            <li key={day.fecha} className="flex justify-center">
              {day.esFuturo ? (
                <button
                  type="button"
                  aria-pressed={day.planeado}
                  aria-label={`${label}. ${day.planeado ? 'Quitar de' : 'Agregar a'} mis días planeados`}
                  onClick={() => onTogglePlanned(day.fecha, !day.planeado)}
                  className="flex min-h-14 w-full flex-col items-center gap-1 rounded-xl py-1 hover:bg-mint-50"
                >
                  {body}
                </button>
              ) : (
                <div aria-label={label} role="img" className="flex min-h-14 w-full flex-col items-center gap-1 py-1">
                  {body}
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        <li className="flex items-center gap-1.5">
          <span className="flex size-4 items-center justify-center rounded-full bg-leaf-600 text-white" aria-hidden="true">
            <Check className="size-3" />
          </span>
          Rutina completada
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-4 rounded-full border-2 border-dashed border-brand-600 bg-mint-50" aria-hidden="true" />
          Día planeado (toca un día que viene para marcarlo)
        </li>
      </ul>

      {notice && (
        <Alert tone={notice.tipo === 'meta-lograda' ? 'success' : 'info'} className="mt-4">
          {notice.texto}
        </Alert>
      )}
      {lastWeekShort && lastClosedWeek && (
        <Alert tone="info" className="mt-4">
          La semana del {formatDayMonth(lastClosedWeek.weekStart)} completaste {lastClosedWeek.completed} de {lastClosedWeek.goal}{' '}
          rutinas. Quedó anotado en tu historial y esta semana es una nueva oportunidad para seguir.
        </Alert>
      )}
      {needsRestart && !notice && !lastWeekShort && (
        <Alert tone="info" className="mt-4">
          Llevas unos días sin practicar y no pasa nada: puedes retomar cuando estés listo/a, aunque sea con una rutina corta.
        </Alert>
      )}

      {state !== 'completada' && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            to={paths.paciente.rutina}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 active:bg-brand-800 sm:flex-1"
          >
            {offerRestart ? <CalendarCheck className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            {offerRestart ? 'Retomar esta semana' : 'Hacer mi rutina'}
          </Link>
          <Button variant="outline" className="h-auto min-h-11 py-2 sm:flex-1" onClick={onConsult}>
            <MessageCircleQuestion className="size-4" aria-hidden="true" />
            Reportar molestia / consultar al kinesiólogo
          </Button>
        </div>
      )}
    </Card>
  )
}
