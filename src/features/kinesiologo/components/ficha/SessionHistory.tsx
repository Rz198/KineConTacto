import { CircleCheck, CircleDashed, CircleX, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, SectionHeading } from '@/components/ui/Card'
import { formatShortDate } from '@/lib/format'
import { difficultyLabels, sessionStatusLabels, type PainCheckIn, type SessionLog, type SessionStatus } from '@/types/clinical'

const statusConfig: Record<SessionStatus, { tone: BadgeTone; icon: LucideIcon }> = {
  completada: { tone: 'success', icon: CircleCheck },
  parcial: { tone: 'warning', icon: CircleDashed },
  omitida: { tone: 'neutral', icon: CircleX },
}

/** Historial de sesiones registradas por el paciente (más recientes primero). */
export function SessionHistory({ sessions, checkIns = [] }: { sessions: SessionLog[]; checkIns?: PainCheckIn[] }) {
  const beforeByDate = new Map(checkIns.map((c) => [c.date, c.pain]))
  return (
    <Card>
      <SectionHeading eyebrow="Historial" title="Sesiones registradas" />
      {sessions.length === 0 ? (
        <p className="text-sm text-ink-soft">Este paciente aún no ha registrado sesiones.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="sr-only">Sesiones registradas por el paciente, de la más reciente a la más antigua</caption>
            <thead className="text-xs font-bold uppercase tracking-wide text-ink-soft">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-4">Fecha</th>
                <th scope="col" className="px-4 py-2">Estado</th>
                <th scope="col" className="px-4 py-2">Dolor antes</th>
                <th scope="col" className="px-4 py-2">Dolor al terminar</th>
                <th scope="col" className="px-4 py-2">Dificultad</th>
                <th scope="col" className="py-2 pl-4">Observaciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sessions.map((session) => {
                const { tone, icon } = statusConfig[session.status]
                return (
                  <tr key={session.id}>
                    <th scope="row" className="whitespace-nowrap py-3 pr-4 font-semibold text-brand-900">
                      {formatShortDate(session.date)}
                    </th>
                    <td className="px-4 py-3">
                      <Badge tone={tone} icon={icon}>
                        {sessionStatusLabels[session.status]}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink">
                      {beforeByDate.has(session.date) ? (
                        `${beforeByDate.get(session.date)}/10`
                      ) : (
                        <>
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">Sin registro</span>
                        </>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink">
                      {session.pain !== null ? (
                        `${session.pain}/10`
                      ) : (
                        <>
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">Sin registro</span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {session.difficulty ? (
                        difficultyLabels[session.difficulty]
                      ) : (
                        <>
                          <span aria-hidden="true">—</span>
                          <span className="sr-only">Sin registro</span>
                        </>
                      )}
                    </td>
                    <td className="py-3 pl-4 text-ink-soft">{session.note ?? ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
