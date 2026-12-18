import { CalendarRange } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/Progress'
import { formatShortDate } from '@/lib/format'
import type { TreatmentPhase } from '@/types/phase'

interface PhaseCardProps {
  phase: TreatmentPhase
  therapistName: string
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * La fase en la que está el paciente, tal como la indicó su kinesiólogo: nombre, semanas y semana en curso.
 * Las semanas miden el tiempo de la fase; las rutinas hechas miden su constancia. Son dos cosas distintas.
 */
export function PhaseCard({ phase, therapistName }: PhaseCardProps) {
  const { state } = phase
  const showRoutines = state !== 'programada' && phase.routinesPrescribed > 0

  return (
    <Card role="region" aria-labelledby="fase-actual" className="p-6">
      <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Tu fase actual</p>
      <h2 id="fase-actual" className="mt-1 text-xl font-bold tracking-tight text-brand-900">
        {phase.name ?? phase.treatmentName}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        {phase.name ? `${phase.treatmentName} · ` : ''}Con {therapistName}
      </p>

      <p className="mt-3 flex items-center gap-2 text-sm text-ink">
        <CalendarRange className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
        <span>
          {plural(phase.durationWeeks, 'semana', 'semanas')} · del {formatShortDate(phase.startDate)} al{' '}
          {formatShortDate(phase.endDate)}
        </span>
      </p>

      {state === 'programada' && (
        <div className="mt-4">
          <Badge tone="info">Empieza el {formatShortDate(phase.startDate)}</Badge>
        </div>
      )}

      {(state === 'en-curso' || state === 'por-revisar') && (
        <ProgressBar
          className="mt-4"
          label={state === 'por-revisar' ? `Completaste las ${phase.durationWeeks} semanas` : `Semana ${phase.currentWeek} de ${phase.durationWeeks}`}
          value={state === 'por-revisar' ? 100 : phase.elapsedPercent}
        />
      )}

      {state === 'en-curso' && phase.currentWeek === phase.durationWeeks && (
        <p className="mt-2 text-sm text-ink-soft">
          Es la última semana de esta fase{phase.daysLeft > 0 ? `: ${plural(phase.daysLeft, 'día', 'días')} por delante` : ''}.
        </p>
      )}

      {showRoutines && (
        <ProgressBar
          className="mt-4"
          label={`Rutinas hechas en esta fase: ${phase.routinesDone} de ${phase.routinesPrescribed}`}
          value={phase.routinesPrescribed > 0 ? (Math.min(phase.routinesDone, phase.routinesPrescribed) / phase.routinesPrescribed) * 100 : 0}
        />
      )}

      {state === 'por-revisar' && (
        <Alert tone="info" title="Tu kinesiólogo revisará tu fase" className="mt-4">
          Ya pasaron las semanas de esta fase. {therapistName} decidirá si pasas a la siguiente o la extiende. Mientras
          tanto, sigue con tu rutina.
        </Alert>
      )}
      {state === 'pausada' && (
        <Alert tone="warning" title="Tu plan está en pausa" className="mt-4">
          Tu kinesiólogo pausó el plan. Cuando lo retome verás aquí tu fase. Si tienes dudas, escríbele por el chat.
        </Alert>
      )}
      {state === 'finalizada' && (
        <Alert tone="success" title="Terminaste tu plan" className="mt-4">
          Tu kinesiólogo dio por finalizado el tratamiento. ¡Buen trabajo!
        </Alert>
      )}
    </Card>
  )
}
