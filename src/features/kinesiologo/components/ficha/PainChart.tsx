import { useState } from 'react'
import { Card, SectionHeading } from '@/components/ui/Card'
import { formatDayMonth } from '@/lib/format'
import type { SessionLog } from '@/types/clinical'

const WIDTH = 640
const HEIGHT = 240
const MARGIN = { top: 18, right: 20, bottom: 32, left: 36 }
const MAX_POINTS = 12
const INTENSE_PAIN = 7

interface Point {
  date: string
  pain: number
}

/**
 * Evolución del dolor (NRS 0–10) en las últimas sesiones con registro. Una sola serie,
 * así que no necesita leyenda: el título la nombra. El detalle exacto está en la tabla de sesiones.
 */
export function PainChart({ sessions }: { sessions: SessionLog[] }) {
  const [active, setActive] = useState<number | null>(null)

  // Más recientes primero → se grafican de izquierda (antigua) a derecha (reciente).
  const points: Point[] = sessions
    .filter((s): s is SessionLog & { pain: number } => s.pain !== null)
    .slice(0, MAX_POINTS)
    .reverse()
    .map((s) => ({ date: s.date, pain: s.pain }))

  const innerWidth = WIDTH - MARGIN.left - MARGIN.right
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const x = (index: number) => MARGIN.left + (points.length > 1 ? (index * innerWidth) / (points.length - 1) : 0)
  const y = (value: number) => MARGIN.top + ((10 - value) * innerHeight) / 10

  const last = points[points.length - 1]
  const shown = active !== null ? points[active] : last

  return (
    <Card>
      <SectionHeading eyebrow="Evolución" title="Dolor informado (NRS 0–10)" />

      {points.length < 2 || !last || !shown ? (
        <p className="text-sm text-ink-soft">Aún no hay suficientes registros de dolor para mostrar la evolución.</p>
      ) : (
        <>
          <p aria-live="polite" className="mb-3 text-sm font-medium text-ink">
            {active === null ? 'Último registro' : 'Registro'}: {formatDayMonth(shown.date)} · dolor{' '}
            <strong className="text-brand-900">{shown.pain}/10</strong>
          </p>

          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role="group"
            aria-label={`Gráfico de dolor de las últimas ${points.length} sesiones. Detalle en la tabla de sesiones.`}
            className="h-auto w-full"
            onMouseLeave={() => setActive(null)}
          >
            {/* Cuadrícula tenue: 0, 5 y 10 */}
            {[0, 5, 10].map((tick) => (
              <g key={tick}>
                <line
                  x1={MARGIN.left}
                  x2={WIDTH - MARGIN.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke="var(--color-line)"
                  strokeWidth={1}
                />
                <text x={MARGIN.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={11} fill="var(--color-ink-soft)">
                  {tick}
                </text>
              </g>
            ))}

            {/* Umbral de dolor intenso */}
            <line
              x1={MARGIN.left}
              x2={WIDTH - MARGIN.right}
              y1={y(INTENSE_PAIN)}
              y2={y(INTENSE_PAIN)}
              stroke="var(--color-danger-500)"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
            <text
              x={WIDTH - MARGIN.right}
              y={y(INTENSE_PAIN) - 5}
              textAnchor="end"
              fontSize={11}
              fill="var(--color-danger-700)"
            >
              7 o más: dolor intenso
            </text>

            {/* Serie */}
            <polyline
              points={points.map((p, i) => `${x(i)},${y(p.pain)}`).join(' ')}
              fill="none"
              stroke="var(--color-brand-600)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.map((p, i) => (
              <circle
                key={p.date}
                cx={x(i)}
                cy={y(p.pain)}
                r={active === i ? 6 : 4.5}
                fill="var(--color-brand-600)"
                stroke="#ffffff"
                strokeWidth={2}
              />
            ))}

            {/* Valor del último punto, rotulado directamente */}
            <text x={x(points.length - 1)} y={y(last.pain) - 12} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--color-brand-900)">
              {last.pain}
            </text>

            {/* Fechas del eje (primera, central y última) */}
            {points.map((p, i) => {
              const isEdge = i === 0 || i === points.length - 1
              const isMiddle = i === Math.floor((points.length - 1) / 2) && points.length >= 5
              if (!isEdge && !isMiddle) return null
              return (
                <text
                  key={`label-${p.date}`}
                  x={x(i)}
                  y={HEIGHT - 10}
                  textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
                  fontSize={11}
                  fill="var(--color-ink-soft)"
                >
                  {formatDayMonth(p.date)}
                </text>
              )
            })}

            {/* Zonas de interacción más grandes que el punto: ratón y teclado */}
            {points.map((p, i) => (
              <circle
                key={`hit-${p.date}`}
                cx={x(i)}
                cy={y(p.pain)}
                r={16}
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={`${formatDayMonth(p.date)}: dolor ${p.pain} de 10`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            ))}
          </svg>
        </>
      )}
    </Card>
  )
}
