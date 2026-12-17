import { useState } from 'react'
import { Card, SectionHeading } from '@/components/ui/Card'
import { formatDayMonth } from '@/lib/format'
import { HIGH_PAIN_FROM } from '@/lib/pain'
import type { PainCheckIn, SessionLog } from '@/types/clinical'

const WIDTH = 640
const HEIGHT = 250
const MARGIN = { top: 20, right: 24, bottom: 32, left: 36 }
const MAX_DAYS = 12

/** Dos series en el mismo eje (0–10). Además del color se distinguen por forma del marcador y trazo. */
const BEFORE_COLOR = '#6d4fc2'
const AFTER_COLOR = 'var(--color-brand-600)'

interface Day {
  date: string
  /** Dolor marcado antes de comenzar la rutina. */
  before: number | null
  /** Dolor informado al terminar la sesión. */
  after: number | null
}

/** Une ambas series por fecha y deja los últimos MAX_DAYS días con algún dato, de antiguo a reciente. */
function buildDays(sessions: SessionLog[], checkIns: PainCheckIn[]): Day[] {
  const byDate = new Map<string, Day>()
  const slot = (date: string): Day => {
    const day = byDate.get(date) ?? { date, before: null, after: null }
    byDate.set(date, day)
    return day
  }
  for (const session of sessions) if (session.pain !== null) slot(session.date).after = session.pain
  for (const checkIn of checkIns) slot(checkIn.date).before = checkIn.pain
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_DAYS)
}

/** Marcador de la leyenda y del gráfico: círculo hueco (antes) o rombo relleno (al terminar). */
function Marker({ kind, x, y, big = false }: { kind: 'before' | 'after'; x: number; y: number; big?: boolean }) {
  if (kind === 'before') {
    return <circle cx={x} cy={y} r={big ? 6.5 : 5} fill="#ffffff" stroke={BEFORE_COLOR} strokeWidth={2.5} />
  }
  const r = big ? 7 : 5.5
  return (
    <polygon
      points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`}
      fill={AFTER_COLOR}
      stroke="#ffffff"
      strokeWidth={1.5}
    />
  )
}

function Legend() {
  return (
    <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink" aria-label="Series del gráfico">
      <li className="flex items-center gap-2">
        <svg width="34" height="14" aria-hidden="true">
          <line x1="0" x2="34" y1="7" y2="7" stroke={BEFORE_COLOR} strokeWidth={2} strokeDasharray="5 3" />
          <Marker kind="before" x={17} y={7} />
        </svg>
        Antes de la rutina
      </li>
      <li className="flex items-center gap-2">
        <svg width="34" height="14" aria-hidden="true">
          <line x1="0" x2="34" y1="7" y2="7" stroke={AFTER_COLOR} strokeWidth={2} />
          <Marker kind="after" x={17} y={7} />
        </svg>
        Al terminar la sesión
      </li>
      <li className="flex items-center gap-2 text-ink-soft">
        <svg width="34" height="14" aria-hidden="true">
          <line x1="0" x2="34" y1="7" y2="7" stroke="var(--color-danger-500)" strokeWidth={1.5} strokeDasharray="1 4" />
        </svg>
        {HIGH_PAIN_FROM} o más: dolor intenso
      </li>
    </ul>
  )
}

const valueText = (value: number | null) => (value === null ? 'sin registro' : `${value}/10`)

/**
 * Evolución del dolor (EVA 0–10): el que el paciente marca ANTES de empezar su rutina y el que informa
 * AL TERMINAR la sesión, en un mismo eje. La tabla de abajo da el detalle exacto de cada día.
 */
export function PainChart({ sessions, checkIns }: { sessions: SessionLog[]; checkIns: PainCheckIn[] }) {
  const [active, setActive] = useState<number | null>(null)

  const days = buildDays(sessions, checkIns)
  const innerWidth = WIDTH - MARGIN.left - MARGIN.right
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const x = (index: number) => MARGIN.left + (days.length > 1 ? (index * innerWidth) / (days.length - 1) : 0)
  const y = (value: number) => MARGIN.top + ((10 - value) * innerHeight) / 10

  const beforePoints = days.flatMap((d, i) => (d.before === null ? [] : [{ i, value: d.before }]))
  const afterPoints = days.flatMap((d, i) => (d.after === null ? [] : [{ i, value: d.after }]))
  const line = (points: { i: number; value: number }[]) => points.map((p) => `${x(p.i)},${y(p.value)}`).join(' ')

  const lastIndex = days.length - 1
  const shownIndex = active ?? lastIndex
  const shown = days[shownIndex]
  const lastBefore = beforePoints[beforePoints.length - 1]
  const lastAfter = afterPoints[afterPoints.length - 1]
  // Rótulo del último valor de cada serie; si coinciden cerca, el más alto va arriba y el otro abajo.
  const labelBelowFor = (mine: { i: number; value: number } | undefined, other: { i: number; value: number } | undefined) =>
    !!mine && !!other && Math.abs(mine.i - other.i) <= 1 && mine.value < other.value

  return (
    <Card>
      <SectionHeading eyebrow="Evolución" title="Dolor informado (EVA 0–10)" />

      {days.length < 2 || !shown ? (
        <p className="text-sm text-ink-soft">Aún no hay suficientes registros de dolor para mostrar la evolución.</p>
      ) : (
        <>
          <Legend />
          <p aria-live="polite" className="mb-3 text-sm font-medium text-ink">
            {active === null ? 'Último día con registro' : 'Día'}: {formatDayMonth(shown.date)} · antes de la rutina{' '}
            <strong className="text-brand-900">{valueText(shown.before)}</strong> · al terminar{' '}
            <strong className="text-brand-900">{valueText(shown.after)}</strong>
          </p>

          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role="group"
            aria-label={`Gráfico de dolor antes de la rutina y al terminar la sesión, últimos ${days.length} días con registro. Detalle en la tabla de abajo.`}
            className="h-auto w-full"
            onMouseLeave={() => setActive(null)}
          >
            {[0, 5, 10].map((tick) => (
              <g key={tick}>
                <line x1={MARGIN.left} x2={WIDTH - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeWidth={1} />
                <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={11} fill="var(--color-ink-soft)">
                  {tick}
                </text>
              </g>
            ))}

            {/* Umbral de dolor intenso */}
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y(HIGH_PAIN_FROM)}
              y2={y(HIGH_PAIN_FROM)}
              stroke="var(--color-danger-500)"
              strokeWidth={1}
              strokeDasharray="1 4"
            />

            {/* Serie «antes» (trazo discontinuo, círculo hueco) y serie «al terminar» (trazo continuo, rombo) */}
            {beforePoints.length > 1 && (
              <polyline
                points={line(beforePoints)}
                fill="none"
                stroke={BEFORE_COLOR}
                strokeWidth={2}
                strokeDasharray="5 3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {afterPoints.length > 1 && (
              <polyline
                points={line(afterPoints)}
                fill="none"
                stroke={AFTER_COLOR}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {afterPoints.map((p) => (
              <Marker key={`a-${days[p.i]?.date}`} kind="after" x={x(p.i)} y={y(p.value)} big={active === p.i} />
            ))}
            {beforePoints.map((p) => (
              <Marker key={`b-${days[p.i]?.date}`} kind="before" x={x(p.i)} y={y(p.value)} big={active === p.i} />
            ))}

            {/* Valor del último punto de cada serie, rotulado directamente */}
            {lastBefore && (
              <text
                x={x(lastBefore.i) + 4}
                y={y(lastBefore.value) + (labelBelowFor(lastBefore, lastAfter) ? 22 : -12)}
                textAnchor="end"
                fontSize={12}
                fontWeight={700}
                fill="var(--color-brand-900)"
              >
                Antes {lastBefore.value}
              </text>
            )}
            {lastAfter && (
              <text
                x={x(lastAfter.i) + 4}
                y={y(lastAfter.value) + (labelBelowFor(lastAfter, lastBefore) ? 22 : -12)}
                textAnchor="end"
                fontSize={12}
                fontWeight={700}
                fill="var(--color-brand-900)"
              >
                Al terminar {lastAfter.value}
              </text>
            )}

            {/* Fechas del eje (primera, central y última) */}
            {days.map((d, i) => {
              const isEdge = i === 0 || i === days.length - 1
              const isMiddle = i === Math.floor((days.length - 1) / 2) && days.length >= 5
              if (!isEdge && !isMiddle) return null
              return (
                <text
                  key={`label-${d.date}`}
                  x={x(i)}
                  y={HEIGHT - 10}
                  textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'}
                  fontSize={11}
                  fill="var(--color-ink-soft)"
                >
                  {formatDayMonth(d.date)}
                </text>
              )
            })}

            {/* Zonas de interacción más grandes que el punto: ratón y teclado */}
            {days.flatMap((d, i) => {
              const targets: { key: string; value: number; label: string }[] = []
              if (d.before !== null) targets.push({ key: 'b', value: d.before, label: `antes de la rutina ${d.before} de 10` })
              if (d.after !== null) targets.push({ key: 'a', value: d.after, label: `al terminar la sesión ${d.after} de 10` })
              return targets.map((t) => (
                <circle
                  key={`hit-${d.date}-${t.key}`}
                  cx={x(i)}
                  cy={y(t.value)}
                  r={14}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${formatDayMonth(d.date)}: dolor ${t.label}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
              ))
            })}
          </svg>

          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold text-brand-700">Ver como tabla</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">Dolor por día, del más reciente al más antiguo</caption>
                <thead className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-4">Fecha</th>
                    <th scope="col" className="px-4 py-2">Antes de la rutina</th>
                    <th scope="col" className="px-4 py-2">Al terminar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...days].reverse().map((d) => (
                    <tr key={d.date}>
                      <th scope="row" className="whitespace-nowrap py-2 pr-4 font-semibold text-brand-900">
                        {formatDayMonth(d.date)}
                      </th>
                      <td className="px-4 py-2 text-ink">{d.before === null ? 'Sin registro' : `${d.before}/10`}</td>
                      <td className="px-4 py-2 text-ink">{d.after === null ? 'Sin registro' : `${d.after}/10`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </Card>
  )
}
