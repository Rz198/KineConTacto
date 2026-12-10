import { Card } from '@/components/ui/Card'
import type { ProgresoGeneral } from './calculations'

interface OverallProgressProps {
  progress: ProgresoGeneral
  inPersonDone: number
  inPersonTotal: number
  homeDone: number
  homeTotal: number
}

const pct = (value: number) => `${Math.round(value)}%`

/** Barra de avance general: lo presencial y lo que se hace en casa suman al mismo total. */
export function OverallProgress({ progress, inPersonDone, inPersonTotal, homeDone, homeTotal }: OverallProgressProps) {
  const total = Math.round(progress.total)

  return (
    <Card aria-labelledby="avance-general" role="region">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="avance-general" className="text-base font-bold text-brand-900">
          Avance general
        </h2>
        <p className="text-2xl font-bold text-brand-900">{total}%</p>
      </div>

      <div
        role="progressbar"
        aria-labelledby="avance-general"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={total}
        aria-valuetext={`${total}% de avance: ${pct(progress.aporte.presencial)} por sesiones presenciales y ${pct(progress.aporte.casa)} por ejercicios en casa`}
        className="mt-3 flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-mint-100"
      >
        <div className="h-full rounded-l-full bg-brand-600" style={{ width: `${progress.aporte.presencial}%` }} />
        <div className="h-full bg-leaf-600" style={{ width: `${progress.aporte.casa}%` }} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="flex items-center gap-2 font-semibold text-brand-900">
            <span className="size-3 rounded-sm bg-brand-600" aria-hidden="true" />
            Sesiones con kinesiólogo: {inPersonDone}/{inPersonTotal}
          </dt>
          <dd className="mt-1 text-xs text-ink-soft">Aportan {pct(progress.aporte.presencial)} de tu avance</dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 font-semibold text-brand-900">
            <span className="size-3 rounded-sm bg-leaf-600" aria-hidden="true" />
            Ejercicios en casa: {homeDone}/{homeTotal}
          </dt>
          <dd className="mt-1 text-xs text-ink-soft">Aportan {pct(progress.aporte.casa)} de tu avance</dd>
        </div>
      </dl>

      <p className="mt-4 rounded-xl bg-mint-50 p-3 text-sm leading-relaxed text-brand-900">
        Tu recuperación avanza sumando tus sesiones presenciales y tus ejercicios en casa. Completar el plan evita recaídas
        incluso cuando el dolor disminuye.
      </p>
    </Card>
  )
}
