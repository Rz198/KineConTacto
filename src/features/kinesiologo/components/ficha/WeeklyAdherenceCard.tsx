import { Card, SectionHeading } from '@/components/ui/Card'
import { formatDayMonth } from '@/lib/format'
import type { WeeklyAdherence } from '@/types/clinical'

/** Sesiones realizadas por semana frente a las prescritas (semana más reciente primero). */
export function WeeklyAdherenceCard({ weeks }: { weeks: WeeklyAdherence[] }) {
  return (
    <Card>
      <SectionHeading eyebrow="Evolución" title="Adherencia por semana" />
      {weeks.length === 0 ? (
        <p className="text-sm text-ink-soft">Aún no hay sesiones registradas.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {weeks.map((week) => {
            const pct = week.prescribed > 0 ? Math.min(100, Math.round((week.done / week.prescribed) * 100)) : 0
            const label = `Semana del ${formatDayMonth(week.weekStart)}`
            return (
              <li key={week.weekStart}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-semibold text-brand-900">{label}</span>
                  <span className="text-ink-soft">
                    {week.done} de {week.prescribed} sesiones
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={label}
                  aria-valuemin={0}
                  aria-valuemax={week.prescribed}
                  aria-valuenow={Math.min(week.done, week.prescribed)}
                  aria-valuetext={`${week.done} de ${week.prescribed} sesiones`}
                  className="h-2.5 overflow-hidden rounded-full bg-mint-100"
                >
                  <div className="h-full rounded-full bg-leaf-600" style={{ width: `${pct}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
